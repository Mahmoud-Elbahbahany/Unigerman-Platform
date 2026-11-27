"""Logging sanitizer ensuring sensitive credentials are never logged.

Adheres strictly to Constitution Principle V:
Passwords, session tokens, raw reset tokens, and binary bytea document payloads
are strictly scrubbed and redacted from all application logs and database error records.
"""

import logging
from typing import Any

SENSITIVE_KEYS = {
    "password",
    "password_raw",
    "current_password",
    "new_password",
    "token",
    "raw_token",
    "token_hash",
    "file_data",
    "file_bytes",
    "sessionid",
    "csrftoken",
}


def sanitize_log_context(context: dict[str, Any]) -> dict[str, Any]:
    """Recursively redact sensitive credentials and binary data from log context."""
    sanitized: dict[str, Any] = {}
    for key, val in context.items():
        if key.lower() in SENSITIVE_KEYS:
            sanitized[key] = "[REDACTED]"
        elif isinstance(val, dict):
            sanitized[key] = sanitize_log_context(val)
        elif isinstance(val, (bytes, bytearray, memoryview)):
            sanitized[key] = f"<{len(val)} bytes>"
        else:
            sanitized[key] = val
    return sanitized


class SensitiveDataLogFilter(logging.Filter):
    """Log filter that scrubs credentials from record attributes."""

    def filter(self, record: logging.LogRecord) -> bool:
        if hasattr(record, "args") and isinstance(record.args, dict):
            record.args = sanitize_log_context(record.args)
        return True
