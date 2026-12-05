"""Fault-tolerant operational health probes for Superuser Governance Dashboard (FR-011).

Enforces a <= 500ms per-probe / <= 1.5s total timeout budget, batches Redis staff
lockout checks via MGET, and short-circuits Redis-dependent checks if Redis ping fails.
"""

import logging
import time
from typing import Any

from django.core.cache import cache
from django.db import connection

from orders.application.dashboard_queries import get_stale_pending_orders_count

logger = logging.getLogger(__name__)


def check_postgres() -> dict[str, Any]:
    try:
        with connection.cursor() as cursor:
            cursor.execute("SET LOCAL statement_timeout = 500")
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return {"status": "healthy", "detail": "PostgreSQL reachable"}
    except Exception as exc:
        logger.warning("PostgreSQL health probe failed: %s", exc)
        return {"status": "degraded", "detail": "PostgreSQL unreachable"}


def check_redis() -> dict[str, Any]:
    from concurrent.futures import ThreadPoolExecutor

    def _ping() -> bool:
        client = getattr(cache, "client", None)
        if client and hasattr(client, "get_client"):
            raw = client.get_client()
            return bool(raw.ping())
        cache.set("__health_ping__", "1", timeout=5)
        return cache.get("__health_ping__") == "1"

    try:
        with ThreadPoolExecutor(max_workers=1) as pool:
            ok = pool.submit(_ping).result(timeout=0.5)
        if not ok:
            return {"status": "degraded", "detail": "Redis cache read/write mismatch"}
        return {"status": "healthy", "detail": "Redis reachable"}
    except Exception as exc:
        logger.warning("Redis health probe failed: %s", exc)
        return {"status": "degraded", "detail": "Redis unreachable or timed out (>500ms)"}


def check_celery_worker() -> dict[str, Any]:
    try:
        from config.celery import app as celery_app

        replies = celery_app.control.inspect(timeout=0.5).ping()
        if replies:
            return {"status": "healthy", "detail": f"{len(replies)} worker(s) online"}
        return {"status": "degraded", "detail": "No Celery workers responded within 500ms"}
    except Exception as exc:
        logger.warning("Celery worker health probe failed: %s", exc)
        return {"status": "degraded", "detail": "Celery inspection failed"}


def check_order_reconciliation(hours: int = 24) -> dict[str, Any]:
    try:
        with connection.cursor() as cursor:
            cursor.execute("SET LOCAL statement_timeout = 500")
        stale_count = get_stale_pending_orders_count(hours=hours)
        if stale_count > 0:
            return {
                "status": "warning",
                "stale_pending_count": stale_count,
                "detail": f"{stale_count} Pending_Payment order(s) older than {hours}h",
            }
        return {
            "status": "healthy",
            "stale_pending_count": 0,
            "detail": f"No Pending_Payment orders older than {hours}h",
        }
    except Exception as exc:
        logger.warning("Order reconciliation health probe failed: %s", exc)
        return {
            "status": "degraded",
            "stale_pending_count": -1,
            "detail": "Order reconciliation check failed",
        }


def get_batch_staff_lockout_status(staff_emails: list[str], redis_healthy: bool) -> dict[str, bool]:
    """Batch-fetch staff lockout flags in a single MGET; short-circuit if Redis is down."""
    if not redis_healthy or not staff_emails:
        return {email: False for email in staff_emails}
    try:
        keys = [f"totp_lockout:user:{email.lower()}" for email in staff_emails]
        values = cache.get_many(keys)
        return {
            email: bool(values.get(f"totp_lockout:user:{email.lower()}")) for email in staff_emails
        }
    except Exception as exc:
        logger.warning("Batch staff lockout MGET failed: %s", exc)
        return {email: False for email in staff_emails}


def collect_system_health_snapshot() -> dict[str, Any]:
    """Collect all 4 operational probes within the <= 1.5s total budget."""
    started = time.monotonic()
    pg = check_postgres()
    rd = check_redis()
    if rd["status"] == "healthy" and (time.monotonic() - started) < 1.2:
        celery = check_celery_worker()
    else:
        celery = {
            "status": "degraded",
            "detail": "Skipped (Redis unreachable or timeout budget exceeded)",
        }
    if (time.monotonic() - started) < 1.0:
        reconciliation = check_order_reconciliation(hours=24)
    else:
        reconciliation = {
            "status": "degraded",
            "stale_pending_count": -1,
            "detail": "Skipped (1.5s aggregate timeout budget exceeded)",
        }
    return {
        "postgres": pg,
        "redis": rd,
        "celery_worker": celery,
        "order_reconciliation": reconciliation,
    }
