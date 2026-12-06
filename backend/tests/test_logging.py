"""Tests for structured JSON logging and PostgreSQL error log handler."""

import io
import json
import logging
from unittest.mock import patch

import pytest

from common.logging import JSONFormatter, PostgreSQLLogHandler, sanitize_dict
from common.models import ApplicationErrorLog


def test_sanitize_dict_redacts_sensitive_keys():
    payload = {
        "user_email": "student@example.com",
        "password": "SuperSecretPassword123!",
        "token": "bearer-xyz-12345",
        "csrf_token": "csrf-secret-value",
        "nested": {
            "card_number": "1234-5678-9012-3456",
            "safe_field": "hello world",
        },
        "file_bytes": b"fake binary data",
    }

    sanitized = sanitize_dict(payload)

    assert sanitized["user_email"] == "student@example.com"
    assert sanitized["password"] == "[REDACTED]"
    assert sanitized["token"] == "[REDACTED]"
    assert sanitized["csrf_token"] == "[REDACTED]"
    assert sanitized["nested"]["card_number"] == "[REDACTED]"
    assert sanitized["nested"]["safe_field"] == "hello world"
    assert sanitized["file_bytes"] == "[BINARY_BYTES_LEN_16]"


def test_sanitize_dict_redacts_totp_recovery_code_keys():
    payload = {
        "recovery_code": "ABCD-EFGH",
        "recovery_codes": ["ABCD-EFGH", "JKLM-NPQR"],
        "backup_code": "STUV-WXYZ",
        "backup_codes": ["2345-6789"],
        "totp_token": "123456",
        "otp_token": "654321",
        "safe_actor": "advisor@unigerman.edu",
    }

    sanitized = sanitize_dict(payload)

    assert sanitized["recovery_code"] == "[REDACTED]"
    assert sanitized["recovery_codes"] == "[REDACTED]"
    assert sanitized["backup_code"] == "[REDACTED]"
    assert sanitized["backup_codes"] == "[REDACTED]"
    assert sanitized["totp_token"] == "[REDACTED]"
    assert sanitized["otp_token"] == "[REDACTED]"
    assert sanitized["safe_actor"] == "advisor@unigerman.edu"


def test_json_formatter_outputs_valid_json():
    formatter = JSONFormatter()
    record = logging.LogRecord(
        name="unigerman.test",
        level=logging.INFO,
        pathname="test.py",
        lineno=10,
        msg="Test message with param: %s",
        args=("sample",),
        exc_info=None,
    )
    record.custom_attr = "custom_value"

    output = formatter.format(record)
    data = json.loads(output)

    assert data["level"] == "INFO"
    assert data["logger"] == "unigerman.test"
    assert data["message"] == "Test message with param: sample"
    assert "timestamp" in data
    assert data["context"]["custom_attr"] == "custom_value"


@pytest.mark.django_db
def test_postgresql_log_handler_creates_error_record():
    handler = PostgreSQLLogHandler()
    logger = logging.getLogger("test_db_logger")
    logger.addHandler(handler)
    logger.setLevel(logging.ERROR)

    record = logging.LogRecord(
        name="unigerman.payments",
        level=logging.ERROR,
        pathname="payments.py",
        lineno=42,
        msg="Payment gateway timed out",
        args=(),
        exc_info=None,
    )
    record.request_path = "/api/v1/checkout/"
    record.client_ip = "192.168.1.100"

    handler.emit(record)

    error_log = ApplicationErrorLog.objects.filter(logger_name="unigerman.payments").first()
    assert error_log is not None
    assert error_log.level == "ERROR"
    assert error_log.message == "Payment gateway timed out"
    assert error_log.request_path == "/api/v1/checkout/"
    assert error_log.context_data.get("client_ip") == "192.168.1.100"


def test_postgresql_log_handler_fallback_to_stderr(monkeypatch):
    handler = PostgreSQLLogHandler()
    stderr_mock = io.StringIO()
    monkeypatch.setattr("sys.stderr", stderr_mock)

    with patch(
        "common.models.ApplicationErrorLog.objects.create",
        side_effect=Exception("DB connection dead"),
    ):
        record = logging.LogRecord(
            name="unigerman.core",
            level=logging.CRITICAL,
            pathname="core.py",
            lineno=99,
            msg="Database server unreachable",
            args=(),
            exc_info=None,
        )
        handler.emit(record)

    output = stderr_mock.getvalue()
    assert "PostgreSQLLogHandler failed to persist log to database" in output
    assert "DB connection dead" in output
