from unittest.mock import patch

import pytest

from authentication.infrastructure.health import (
    collect_system_health_snapshot,
    get_batch_staff_lockout_status,
)


@pytest.mark.django_db
def test_health_snapshot_short_circuits_celery_when_redis_degraded():
    with (
        patch(
            "authentication.infrastructure.health.check_postgres",
            return_value={"status": "healthy", "detail": "ok"},
        ),
        patch(
            "authentication.infrastructure.health.check_redis",
            return_value={"status": "degraded", "detail": "down"},
        ),
        patch(
            "authentication.infrastructure.health.check_order_reconciliation",
            return_value={"status": "healthy", "stale_pending_count": 0, "detail": "ok"},
        ),
    ):
        snap = collect_system_health_snapshot()
        assert snap["postgres"]["status"] == "healthy"
        assert snap["redis"]["status"] == "degraded"
        assert snap["celery_worker"]["status"] == "degraded"
        assert "Skipped" in snap["celery_worker"]["detail"]


def test_batch_staff_lockout_short_circuits_when_redis_unhealthy():
    result = get_batch_staff_lockout_status(["a@example.com", "b@example.com"], redis_healthy=False)
    assert result == {"a@example.com": False, "b@example.com": False}
