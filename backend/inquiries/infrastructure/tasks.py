import logging

from celery import shared_task
from celery.exceptions import MaxRetriesExceededError
from django.conf import settings
from django.core.mail import send_mail

from inquiries.infrastructure.models import Inquiry

logger = logging.getLogger("unigerman.inquiries.tasks")


@shared_task(bind=True, max_retries=3, name="inquiries.dispatch_inquiry_notification")
def dispatch_inquiry_notification(self, inquiry_id: str) -> None:
    inquiry = Inquiry.objects.get(id=inquiry_id)
    mailbox = (
        settings.INQUIRY_EMAIL_NEW_CAIRO
        if inquiry.branch_id == Inquiry.Branch.NEW_CAIRO
        else settings.INQUIRY_EMAIL_MAADI
    )
    try:
        send_mail(
            subject=f"New {inquiry.branch_id} inquiry",
            message=(
                f"Name: {inquiry.name}\nEmail: {inquiry.email}\n"
                f"Phone: {inquiry.phone}\nInterest: {inquiry.service_interest}\n\n{inquiry.message}"
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[mailbox],
            fail_silently=False,
        )
    except Exception as exc:
        try:
            raise self.retry(exc=exc, countdown=2**self.request.retries)
        except MaxRetriesExceededError:
            logger.error(
                "Inquiry notification failed",
                extra={"inquiry_id": str(inquiry.id), "branch": inquiry.branch_id},
            )
