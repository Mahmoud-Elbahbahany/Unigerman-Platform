"""Phase 0 regression tests for emergency security and runtime blockers."""

from unittest.mock import MagicMock

from django.conf import settings
from django.test import RequestFactory

from common.ip import get_client_ip
from config.celery import app as celery_app


def test_celery_discovers_all_authentication_tasks():
    celery_app.autodiscover_tasks(force=True)
    expected = {
        "authentication.infrastructure.tasks.send_verification_email_task",
        "authentication.infrastructure.tasks.send_password_reset_email_task",
        "authentication.infrastructure.tasks.send_email_change_confirmation_task",
        "authentication.infrastructure.tasks.cleanup_expired_sessions_task",
    }
    registered = set(celery_app.tasks.keys())
    assert expected.issubset(registered)
    assert "cleanup-expired-sessions-daily" in settings.CELERY_BEAT_SCHEDULE


def test_get_client_ip_ignores_spoofed_headers_from_untrusted_peer():
    rf = RequestFactory()
    req = rf.get(
        "/",
        REMOTE_ADDR="203.0.113.55",
        HTTP_X_FORWARDED_FOR="198.51.100.1, 127.0.0.1",
        HTTP_X_REAL_IP="198.51.100.1",
    )
    assert get_client_ip(req) == "203.0.113.55"


def test_get_client_ip_extracts_rightmost_untrusted_hop_from_trusted_proxy():
    rf = RequestFactory()
    req = rf.get(
        "/",
        REMOTE_ADDR="127.0.0.1",
        HTTP_X_FORWARDED_FOR="1.2.3.4, 198.51.100.99",
    )
    assert get_client_ip(req) == "198.51.100.99"


def test_pgbouncer_transaction_pooling_settings():
    db_cfg = settings.DATABASES["default"]
    assert db_cfg.get("DISABLE_SERVER_SIDE_CURSORS") is True
    assert db_cfg.get("OPTIONS", {}).get("prepare_threshold") is None
    assert hasattr(settings, "BACKEND_URL")


def test_user_dossier_admin_locks_privilege_fields_for_non_superusers():
    from authentication.infrastructure.admin import UserDossierAdmin
    from authentication.infrastructure.models import User

    admin_instance = UserDossierAdmin(User, MagicMock())
    staff_request = MagicMock()
    staff_request.user = MagicMock(is_active=True, is_staff=True, is_superuser=False)

    readonly = admin_instance.get_readonly_fields(staff_request)
    for field in ("is_staff", "is_superuser", "is_totp_enabled", "groups", "user_permissions"):
        assert field in readonly

    superuser_obj = MagicMock(is_superuser=True)
    assert admin_instance.has_change_permission(staff_request, obj=superuser_obj) is False
    assert admin_instance.has_delete_permission(staff_request, obj=superuser_obj) is False
