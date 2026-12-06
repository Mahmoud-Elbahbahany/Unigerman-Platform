"""Celery tasks for payment receipts, staff alerts, and automated reconciliation.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.3, §1.4, §10
- specs/008-paymob-celery-worker/spec.md (US4, US5)
- specs/008-paymob-celery-worker/research.md §4 & §5
- specs/008-paymob-celery-worker/tasks.md (T021, T025)
"""

import logging
from datetime import timedelta
from decimal import Decimal

from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone

from orders.infrastructure.models import Order, PaymentTransaction

logger = logging.getLogger("unigerman.orders.tasks")


@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    retry_backoff=True,
    retry_backoff_max=600,
    name="orders.send_payment_receipt_email",
)
def send_payment_receipt_email(self, order_number: str) -> bool:
    """Deliver itemized payment receipt over TLS in the customer's chosen language.

    Citing spec.md (US4) and quickstart.md Scenario 4.
    """
    try:
        order = (
            Order.objects.select_related("user")
            .prefetch_related("items__product")
            .get(order_number=order_number)
        )
    except Order.DoesNotExist:
        logger.error("Order %s not found for receipt email dispatch.", order_number)
        return False

    latest_tx = (
        PaymentTransaction.objects.filter(order=order, status="SUCCESS")
        .order_by("-created_at")
        .first()
    )

    context = {
        "order": order,
        "transaction": latest_tx,
        "items": order.items.all(),
    }

    locale = order.locale or "ar"
    if locale == "en":
        subject = f"UniGerman Payment Receipt - {order.order_number}"
        html_template = "emails/receipt_en.html"
        txt_template = "emails/receipt_en.txt"
    else:
        subject = f"إيصال سداد منصة UniGerman - {order.order_number}"
        html_template = "emails/receipt_ar.html"
        txt_template = "emails/receipt_ar.txt"

    try:
        html_content = render_to_string(html_template, context)
        text_content = render_to_string(txt_template, context)

        from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@unigerman.edu")
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=from_email,
            to=[order.customer_email],
        )
        msg.attach_alternative(html_content, "text/html")
        msg.send(fail_silently=False)

        logger.info(
            "Payment receipt email dispatched to %s for order %s (locale=%s).",
            order.customer_email,
            order.order_number,
            locale,
        )
        return True
    except Exception as exc:
        logger.warning(
            "Failed sending payment receipt email for order %s: %s. Scheduling retry...",
            order_number,
            exc,
        )
        raise self.retry(exc=exc) from exc


@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    retry_backoff=True,
    retry_backoff_max=600,
    name="orders.notify_staff_new_paid_order",
)
def notify_staff_new_paid_order(self, order_number: str) -> bool:
    """Alert intake advisors regarding newly paid orders over TLS in English.

    Citing spec.md (US4).
    """
    try:
        order = (
            Order.objects.select_related("user")
            .prefetch_related("items__product")
            .get(order_number=order_number)
        )
    except Order.DoesNotExist:
        logger.error("Order %s not found for staff notification.", order_number)
        return False

    context = {
        "order": order,
        "items": order.items.all(),
    }

    subject = f"[STAFF ALERT] New Paid Order Confirmed: {order.order_number}"
    staff_recipient = getattr(settings, "STAFF_NOTIFICATION_EMAIL", "staff-orders@unigerman.edu")
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@unigerman.edu")

    try:
        html_content = render_to_string("emails/staff_notification.html", context)
        text_content = f"New paid order confirmed: {order.order_number}. Customer: {order.customer_first_name} {order.customer_last_name} ({order.customer_email}). Total: {order.total_egp} EGP."

        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=from_email,
            to=[staff_recipient],
        )
        msg.attach_alternative(html_content, "text/html")
        msg.send(fail_silently=False)

        logger.info(
            "Staff notification email dispatched to %s for order %s.",
            staff_recipient,
            order.order_number,
        )
        return True
    except Exception as exc:
        logger.warning(
            "Failed sending staff notification for order %s: %s. Scheduling retry...",
            order_number,
            exc,
        )
        raise self.retry(exc=exc) from exc


@shared_task(name="orders.reconcile_pending_orders")
def reconcile_pending_orders() -> dict[str, int]:
    """Periodic Celery Beat task executing every 15 minutes.

    - Bulk updates orders older than 24 hours from Pending_Payment to Expired.
    - Inspects pending orders between 30 minutes and 24 hours (bounded [:50])
      against Paymob Transaction Inquiry API to recover dropped callbacks (TRK-002).
    Citing data-model.md §2.2, research.md §5, and quickstart.md Scenario 5.
    """
    now = timezone.now()
    twenty_four_hours_ago = now - timedelta(hours=24)
    thirty_mins_ago = now - timedelta(minutes=30)

    # 1. Bulk retirement of stale pending orders (> 24 hours)
    expired_count = Order.objects.filter(
        status=Order.Status.PENDING_PAYMENT,
        created_at__lt=twenty_four_hours_ago,
    ).update(status=Order.Status.EXPIRED)

    if expired_count > 0:
        logger.info("Bulk-expired %d stale orders older than 24 hours.", expired_count)

    # 2. Query Paymob for pending candidates in reconciliation window [30m, 24h] bounded [:50]
    candidates = list(
        Order.objects.filter(
            status=Order.Status.PENDING_PAYMENT,
            created_at__lte=thirty_mins_ago,
            created_at__gte=twenty_four_hours_ago,
        ).order_by("created_at")[:50]
    )

    reconciled_count = 0
    from orders.infrastructure.gateways.factory import PaymentGatewayFactory

    gateway = PaymentGatewayFactory.get_gateway()

    for order in candidates:
        if not order.payment_intention_id:
            # Expire orphaned orders with no Paymob intention past the 30-min TTL (EGM M-09)
            Order.objects.filter(
                pk=order.pk,
                status=Order.Status.PENDING_PAYMENT,
                payment_intention_id__isnull=True,
            ).update(status=Order.Status.EXPIRED)
            continue

        try:
            tx_data = gateway.query_transaction(order.payment_intention_id)
            if not tx_data:
                continue

            # Check if transaction was successful
            is_success = bool(
                tx_data.get("success") is True
                and not tx_data.get("is_voided")
                and not tx_data.get("is_refunded")
            )
            amount_cents = int(tx_data.get("amount_cents") or 0)
            expected_cents = int(Decimal(str(order.total_egp)) * 100)

            if is_success and amount_cents == expected_cents:
                from orders.application.payment_service import PaymentService

                service = PaymentService(gateway=gateway)
                service.process_webhook(tx_data)
                reconciled_count += 1
                logger.info(
                    "Reconciled pending order %s as PAID from Paymob inquiry.",
                    order.order_number,
                )
        except Exception as exc:
            logger.error("Error reconciling order %s: %s", order.order_number, exc)

    return {
        "expired": expired_count,
        "reconciled": reconciled_count,
        "candidatesChecked": len(candidates),
    }


@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    retry_backoff=True,
    retry_backoff_max=600,
    name="orders.send_order_refund_email",
)
def send_order_refund_email(self, order_number: str) -> bool:
    """Deliver bilingual refund confirmation email over TLS after confirmed refund."""
    from orders.infrastructure.models import OrderRefundRecord

    try:
        order = Order.objects.select_related("user").get(order_number=order_number)
    except Order.DoesNotExist:
        logger.error("Order %s not found for refund email dispatch.", order_number)
        return False

    refund_record = OrderRefundRecord.objects.filter(
        order=order, status=OrderRefundRecord.Status.CONFIRMED
    ).first()
    if not refund_record:
        logger.warning("Confirmed refund record not found for order %s.", order_number)
        return False

    locale = order.locale if order.locale in ("en", "ar") else "en"
    context = {
        "order": order,
        "refund_record": refund_record,
        "locale": locale,
    }

    if locale == "ar":
        subject = f"تأكيد استرداد الطلب - منصة UniGerman - {order.order_number}"
        html_template = "emails/refund_ar.html"
        txt_template = "emails/refund_ar.txt"
    else:
        subject = f"UniGerman Refund Confirmation - {order.order_number}"
        html_template = "emails/refund_en.html"
        txt_template = "emails/refund_en.txt"

    try:
        html_content = render_to_string(html_template, context)
        text_content = render_to_string(txt_template, context)

        from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@unigerman.edu")
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=from_email,
            to=[order.customer_email],
        )
        msg.attach_alternative(html_content, "text/html")
        msg.send(fail_silently=False)

        logger.info(
            "Order refund email dispatched to %s for order %s (locale=%s).",
            order.customer_email,
            order.order_number,
            locale,
        )
        return True
    except Exception as exc:
        logger.warning(
            "Failed sending refund email for order %s: %s. Scheduling retry...",
            order_number,
            exc,
        )
        raise self.retry(exc=exc) from exc


@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    retry_backoff=True,
    retry_backoff_max=600,
    name="orders.send_order_cancelled_email",
)
def send_order_cancelled_email(self, order_number: str, reason: str = "") -> bool:
    """Deliver bilingual cancellation notification email after staff cancels an unpaid order."""
    try:
        order = Order.objects.select_related("user").get(order_number=order_number)
    except Order.DoesNotExist:
        logger.error("Order %s not found for cancellation email dispatch.", order_number)
        return False

    locale = order.locale if order.locale in ("en", "ar") else "en"
    context = {
        "order": order,
        "reason": reason or "Cancelled by staff administration",
        "locale": locale,
    }

    if locale == "ar":
        subject = f"إشعار إلغاء الطلب - منصة UniGerman - {order.order_number}"
        html_template = "emails/cancelled_ar.html"
        txt_template = "emails/cancelled_ar.txt"
    else:
        subject = f"UniGerman Order Cancelled - {order.order_number}"
        html_template = "emails/cancelled_en.html"
        txt_template = "emails/cancelled_en.txt"

    try:
        html_content = render_to_string(html_template, context)
        text_content = render_to_string(txt_template, context)

        from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@unigerman.edu")
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=from_email,
            to=[order.customer_email],
        )
        msg.attach_alternative(html_content, "text/html")
        msg.send(fail_silently=False)

        logger.info(
            "Order cancellation email dispatched to %s for order %s (locale=%s).",
            order.customer_email,
            order.order_number,
            locale,
        )
        return True
    except Exception as exc:
        logger.warning(
            "Failed sending cancellation email for order %s: %s. Scheduling retry...",
            order_number,
            exc,
        )
        raise self.retry(exc=exc) from exc


@shared_task(name="orders.expire_stale_refund_attempts")
def expire_stale_refund_attempts() -> int:
    """Mark Pending refund attempts older than 2 minutes as Failed without calling Paymob."""
    from django.db import transaction

    from authentication.infrastructure.audit import log_admin_mutation
    from orders.infrastructure.models import OrderRefundRecord

    cutoff = timezone.now() - timedelta(minutes=2)
    expired_count = 0

    with transaction.atomic():
        stale_records = (
            OrderRefundRecord.objects.select_for_update(skip_locked=True, of=("self",))
            .select_related("order", "refunded_by")
            .filter(
                status=OrderRefundRecord.Status.PENDING,
                pending_since__lt=cutoff,
            )
        )
        for record in stale_records:
            if (
                record.status != OrderRefundRecord.Status.PENDING
                or not record.pending_since
                or record.pending_since >= cutoff
            ):
                continue

            record.status = OrderRefundRecord.Status.FAILED
            record.failure_reason = (
                "Refund attempt timed out after 2 minutes without gateway confirmation."
            )
            record.pending_since = None
            record.save(update_fields=["status", "failure_reason", "pending_since", "updated_at"])

            log_admin_mutation(
                user=record.refunded_by,
                ip_address="127.0.0.1",
                action_flag="REFUND",
                content_type="orders.Order",
                object_id=str(record.order_id),
                object_repr=f"Order {str(record.order_id)[:8]} - Refund Failed (Expired)",
                change_message={
                    "outcome": "failed",
                    "status": OrderRefundRecord.Status.FAILED,
                    "refund_record_id": str(record.id),
                    "reason": record.reason,
                    "failure_reason": record.failure_reason,
                },
            )
            expired_count += 1

    if expired_count:
        logger.info("Expired %d stale Pending refund attempt(s).", expired_count)
    return expired_count
