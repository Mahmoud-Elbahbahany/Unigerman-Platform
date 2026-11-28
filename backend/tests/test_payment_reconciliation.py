"""Unit tests for periodic payment reconciliation and order expiration tasks.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.4
- specs/008-paymob-celery-worker/spec.md (US5)
- specs/008-paymob-celery-worker/quickstart.md §Scenario 5
- specs/008-paymob-celery-worker/tasks.md (T023)
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import patch

import pytest

from orders.infrastructure.models import Order, PaymentTransaction
from orders.infrastructure.tasks import reconcile_pending_orders


@pytest.fixture
def make_order(db):
    def _create(
        order_number: str,
        hours_ago: float,
        total_egp: Decimal = Decimal("1500.00"),
        intention_id: str = "",
    ):
        order = Order.objects.create(
            order_number=order_number,
            status=Order.Status.PENDING_PAYMENT,
            total_egp=total_egp,
            customer_first_name="Tarek",
            customer_last_name="Farouk",
            customer_email="tarek@example.com",
            customer_phone="+201012345678",
            billing_name="Tarek Farouk",
            billing_address="10 Zamalek",
            billing_country="Egypt",
            terms_agreed=True,
            payment_intention_id=intention_id,
        )
        # Backdate created_at directly
        backdated = datetime.now(UTC) - timedelta(hours=hours_ago)
        Order.objects.filter(pk=order.pk).update(created_at=backdated)
        order.refresh_from_db()
        return order

    return _create


@pytest.mark.django_db
def test_reconcile_bulk_expires_orders_older_than_24h(make_order):
    """Orders in Pending_Payment older than 24 hours must be bulk-updated to Expired."""
    order_stale = make_order("UG-20261128-STALE001", hours_ago=25.0)
    order_recent = make_order("UG-20261128-RECENT01", hours_ago=2.0)

    summary = reconcile_pending_orders()

    assert summary["expired"] >= 1
    order_stale.refresh_from_db()
    assert order_stale.status == Order.Status.EXPIRED

    order_recent.refresh_from_db()
    assert order_recent.status == Order.Status.PENDING_PAYMENT


@pytest.mark.django_db
@patch("orders.infrastructure.gateways.paymob.PaymobGateway.query_transaction")
def test_reconcile_fulfills_paid_order_in_window(mock_query, make_order):
    """Pending orders between 30m and 24h confirmed by Paymob are transitioned to PAID."""
    order_candidate = make_order(
        "UG-20261128-RECON001",
        hours_ago=0.75,  # 45 minutes ago
        total_egp=Decimal("2000.00"),
        intention_id="cs_intent_998877",
    )

    mock_query.return_value = {
        "id": 99887766,
        "success": True,
        "is_voided": False,
        "is_refunded": False,
        "amount_cents": 200000,
        "currency": "EGP",
        "order": {"merchant_order_id": order_candidate.order_number},
        "source_data": {"type": "card", "sub_type": "Visa", "pan": "1234"},
        "created_at": datetime.now(UTC).isoformat(),
    }

    summary = reconcile_pending_orders()

    assert summary["reconciled"] == 1
    order_candidate.refresh_from_db()
    assert order_candidate.status == Order.Status.PAID
    assert order_candidate.paid_at is not None

    tx = PaymentTransaction.objects.get(gateway_transaction_id="99887766")
    assert tx.status == "SUCCESS"
    assert tx.amount_cents == 200000
    assert tx.amount_egp == Decimal("2000.00")


@pytest.mark.django_db
@patch("orders.infrastructure.gateways.paymob.PaymobGateway.query_transaction")
def test_reconcile_skips_failed_or_missing_inquiry(mock_query, make_order):
    """Pending orders where Paymob inquiry fails or indicates uncompleted payment remain pending."""
    order_candidate = make_order(
        "UG-20261128-SKIP0001",
        hours_ago=1.0,
        total_egp=Decimal("1500.00"),
        intention_id="cs_intent_unpaid",
    )

    # Incomplete transaction
    mock_query.return_value = {
        "id": 55443322,
        "success": False,
        "amount_cents": 150000,
    }

    summary = reconcile_pending_orders()

    assert summary["reconciled"] == 0
    order_candidate.refresh_from_db()
    assert order_candidate.status == Order.Status.PENDING_PAYMENT
