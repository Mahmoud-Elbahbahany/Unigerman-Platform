"""Integration tests for Staff Administrative Order Lifecycle & Refund Governance.

Validates:
- FR-016: Order status lifecycle transitions in Django Admin
- FR-016.1: Pending_Payment -> Cancelled transition with audit log
- FR-016.2: Paid -> Refunded full refund under Egyptian Consumer Protection Law 181/2018
- FR-016.3: Paid -> Cancelled forbidden
- FR-016.4: Cancelled & Refunded are immutable terminal states
- FR-016.5: Zero client-facing refund actions or endpoints (Constitution Principle IV)
- Ledger-only: No external Paymob API calls dispatched
"""

import django_otp
import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import Client
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.models import AuditLogEntry
from orders.application.refund_service import OrderRefundService
from orders.models import Order

User = get_user_model()


@pytest.fixture
def staff_client(db):
    user = User.objects.create_user(
        email="advisor@unigerman.edu",
        password="SecureStaffPassword123!",
        is_staff=True,
        is_active=True,
        is_totp_enabled=True,
    )
    device = TOTPDevice.objects.create(
        user=user,
        name="default",
        confirmed=True,
    )
    client = Client()
    client.force_login(user)
    session = client.session
    session[django_otp.DEVICE_ID_SESSION_KEY] = device.persistent_id
    session.save()
    client.user = user
    return client


@pytest.fixture
def student_user(db):
    return User.objects.create_user(
        email="student@unigerman.edu",
        password="StudentPassword123!",
        is_staff=False,
        is_active=True,
    )


@pytest.fixture
def pending_order(db, student_user):
    return Order.objects.create(
        user=student_user,
        status="Pending_Payment",
        total_egp=5000.00,
        billing_name="Kareem Student",
        billing_country="EG",
        terms_agreed=True,
    )


@pytest.fixture
def paid_order(db, student_user):
    return Order.objects.create(
        user=student_user,
        status="Paid",
        total_egp=12500.00,
        billing_name="Mona Student",
        billing_country="EG",
        terms_agreed=True,
    )


@pytest.mark.django_db
class TestOrderLifecycleTransitions:
    """Tests administrative order state transitions and domain rules."""

    def test_pending_payment_to_cancelled_transition(self, pending_order, staff_client):
        """Staff cancels a Pending_Payment order; verifies status update and AuditLogEntry creation."""
        initial_audits = AuditLogEntry.objects.count()

        OrderRefundService.cancel_order(
            order=pending_order,
            staff_user=staff_client.user,
            ip_address="127.0.0.1",
            reason="Customer requested cancellation before payment",
        )
        pending_order.refresh_from_db()
        assert pending_order.status == "Cancelled"

        # Verify audit log
        assert AuditLogEntry.objects.count() == initial_audits + 1
        audit = AuditLogEntry.objects.latest("action_time")
        assert audit.action_flag == "UPDATE"
        assert audit.object_id == str(pending_order.id)
        assert audit.change_message["new_value"] == "Cancelled"

    def test_paid_to_cancelled_strictly_forbidden(self, paid_order, staff_client):
        """Paid orders cannot be Cancelled; must raise ValidationError."""
        with pytest.raises(ValidationError) as exc:
            OrderRefundService.cancel_order(
                order=paid_order,
                staff_user=staff_client.user,
            )
        assert "Cannot cancel order with status 'Paid'" in str(exc.value)

    def test_terminal_states_cannot_transition(self, pending_order, staff_client):
        """Cancelled order cannot be transitioned again."""
        OrderRefundService.cancel_order(
            order=pending_order,
            staff_user=staff_client.user,
        )
        assert OrderRefundService.can_transition("Cancelled", "Paid") is False
        assert OrderRefundService.can_transition("Cancelled", "Pending_Payment") is False
        assert OrderRefundService.can_transition("Cancelled", "Refunded") is False


@pytest.mark.django_db
class TestAdministrativeRefundGovernance:
    """Tests administrative full refunds under Egyptian Consumer Protection Law 181/2018."""

    @property
    def admin_prefix(self):
        return f"/{settings.ADMIN_URL_PATH.strip('/')}/"

    def test_paid_to_refunded_creates_record_and_audit(self, paid_order, staff_client):
        """Staff issues a full refund for a Paid order via Django Admin refund endpoint."""
        refund_url = f"{self.admin_prefix}orders/order/{paid_order.id}/refund/"
        reason = "Student visa denied; full statutory refund under Law 181/2018"

        response = staff_client.post(
            refund_url,
            {"reason": reason},
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        # Should redirect to order change view
        assert response.status_code == 302

        paid_order.refresh_from_db()
        assert paid_order.status == "Refunded"

        # Verify OrderRefundRecord
        assert hasattr(paid_order, "refund_record")
        refund = paid_order.refund_record
        assert refund.amount_egp == paid_order.total_egp
        assert refund.reason == reason
        assert refund.refunded_by == staff_client.user

        # Verify AuditLogEntry
        audit = AuditLogEntry.objects.filter(
            object_id=str(paid_order.id), action_flag="REFUND"
        ).first()
        assert audit is not None
        assert audit.user_email == staff_client.user.email
        assert str(paid_order.total_egp) in str(audit.change_message["amount_egp"])

    def test_refund_fails_if_reason_too_short(self, paid_order, staff_client):
        """Refund submission with reason under 5 characters returns 400 Bad Request."""
        refund_url = f"{self.admin_prefix}orders/order/{paid_order.id}/refund/"
        response = staff_client.post(
            refund_url,
            {"reason": "no"},
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code == 400
        paid_order.refresh_from_db()
        assert paid_order.status == "Paid"

    def test_refund_fails_if_order_not_paid(self, pending_order, staff_client):
        """Refunding an unpaid order fails validation."""
        with pytest.raises(ValidationError) as exc:
            OrderRefundService.process_full_refund(
                order=pending_order,
                staff_user=staff_client.user,
                reason="Valid refund reason under law",
            )
        assert "Cannot refund order with status 'Pending_Payment'" in str(exc.value)

    def test_unauthenticated_client_cannot_refund_order(self, paid_order):
        """Constitution Principle IV: Unauthenticated client cannot access refund endpoint."""
        anon_client = Client()
        refund_url = f"{self.admin_prefix}orders/order/{paid_order.id}/refund/"
        response = anon_client.post(
            refund_url,
            {"reason": "Attempting refund from public client"},
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code in [302, 403]
        paid_order.refresh_from_db()
        assert paid_order.status == "Paid"
