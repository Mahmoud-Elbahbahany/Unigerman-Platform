"""Structured JSON logging and PostgreSQL in-database error logging handler.

Adheres strictly to Constitution Principle V:
- Emits structured JSON logs.
- Stores application errors in PostgreSQL inside the backend topology.
- Scrubs sensitive tokens, passwords, CSRF tokens, session cookies, Paymob secrets,
  and uploaded document bytes.
- Falls back gracefully to sys.stderr on database connection errors.
"""

import json
import logging
import sys
import traceback
from datetime import datetime

SENSITIVE_KEYS = {
    "password",
    "secret",
    "token",
    "authorization",
    "cookie",
    "session",
    "sessionid",
    "csrftoken",
    "csrf_token",
    "csrfmiddlewaretoken",
    "paymob",
    "hmac",
    "file_data",
    "bytes",
    "card",
    "cvv",
    "key",
    "api_key",
    "recovery_code",
    "backup_code",
}


def sanitize_value(key: str, val):
    """Recursively scrub values matching sensitive patterns."""
    if isinstance(val, bytes):
        return f"[BINARY_BYTES_LEN_{len(val)}]"

    key_lower = str(key).lower()
    for sensitive in SENSITIVE_KEYS:
        if sensitive in key_lower:
            return "[REDACTED]"

    if isinstance(val, dict):
        return {k: sanitize_value(k, v) for k, v in val.items()}
    if isinstance(val, (list, tuple)):
        return [sanitize_value(key, item) for item in val]
    return val


def sanitize_dict(data: dict) -> dict:
    """Sanitize all key-value pairs in a dictionary."""
    if not isinstance(data, dict):
        return {}
    return {k: sanitize_value(k, v) for k, v in data.items()}


class JSONFormatter(logging.Formatter):
    """Formats log records as structured single-line JSON."""

    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "timestamp": datetime.fromtimestamp(record.created).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "line": record.lineno,
        }

        if record.exc_info:
            log_entry["stack_trace"] = self.formatException(record.exc_info)

        # Include sanitized custom extra attributes if present
        extra = {}
        for k, v in record.__dict__.items():
            if k not in (
                "args",
                "asctime",
                "created",
                "exc_info",
                "exc_text",
                "filename",
                "funcName",
                "id",
                "levelname",
                "levelno",
                "lineno",
                "module",
                "msecs",
                "message",
                "msg",
                "name",
                "pathname",
                "process",
                "processName",
                "relativeCreated",
                "stack_info",
                "thread",
                "threadName",
            ):
                extra[k] = v

        if extra:
            log_entry["context"] = sanitize_dict(extra)

        return json.dumps(log_entry, default=str)


class PostgreSQLLogHandler(logging.Handler):
    """Handler that persists ERROR and CRITICAL logs to PostgreSQL table ApplicationErrorLog.

    Falls back safely to sys.stderr if database insertion fails.
    """

    def __init__(self, level=logging.ERROR):
        super().__init__(level=level)

    def emit(self, record: logging.LogRecord):
        try:
            # Lazily import model to avoid circular imports during Django initialization
            from common.models import ApplicationErrorLog

            message = record.getMessage()
            stack_trace = None
            if record.exc_info:
                stack_trace = "".join(traceback.format_exception(*record.exc_info))

            request_path = getattr(record, "request_path", None)
            if not request_path and hasattr(record, "request"):
                request_path = getattr(record.request, "path", None)

            context_data = {}
            for k, v in record.__dict__.items():
                if k not in (
                    "args",
                    "asctime",
                    "created",
                    "exc_info",
                    "exc_text",
                    "filename",
                    "funcName",
                    "id",
                    "levelname",
                    "levelno",
                    "lineno",
                    "module",
                    "msecs",
                    "message",
                    "msg",
                    "name",
                    "pathname",
                    "process",
                    "processName",
                    "relativeCreated",
                    "stack_info",
                    "thread",
                    "threadName",
                    "request",
                ):
                    context_data[k] = v

            sanitized_context = json.loads(json.dumps(sanitize_dict(context_data), default=str))

            from django.db import connection

            if connection.in_atomic_block and connection.needs_rollback:
                raise RuntimeError("Deferring DB error log inside rolled-back atomic block")

            ApplicationErrorLog.objects.create(
                level=record.levelname,
                logger_name=record.name[:255],
                message=message,
                stack_trace=stack_trace,
                context_data=sanitized_context,
                request_path=str(request_path)[:512] if request_path else None,
            )
        except Exception as fallback_exc:
            # Under database connectivity issues, emit formatted JSON to stderr
            fallback_payload = {
                "error": "PostgreSQLLogHandler failed to persist log to database",
                "fallback_reason": str(fallback_exc),
                "original_level": record.levelname,
                "original_logger": record.name,
                "original_message": record.getMessage(),
                "timestamp": datetime.fromtimestamp(record.created).isoformat(),
            }
            sys.stderr.write(json.dumps(fallback_payload) + "\n")
            sys.stderr.flush()
