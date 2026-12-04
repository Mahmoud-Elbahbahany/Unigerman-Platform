"""Persist a validated inquiry. Catalog slugs come from the catalog application port."""

from catalog.application.public_listings import list_published_categories
from inquiries.domain.inquiry import BRANCHES, normalize_phone, validate_message, validate_name
from inquiries.infrastructure.models import Inquiry


class InquiryRejected(Exception):
    def __init__(self, fields: dict):
        self.fields = fields


def submit(*, name, email, phone, branch_id, service_interest, message) -> Inquiry:
    errors = {}
    try:
        name = validate_name(name)
    except ValueError:
        errors["name"] = ["Enter 2 to 120 characters."]
    email = (email or "").strip().lower()
    if "@" not in email or len(email) > 254:
        errors["email"] = ["Enter a valid email."]
    try:
        phone = normalize_phone(phone)
    except ValueError:
        errors["phone"] = ["Enter an Egyptian mobile number."]
    if branch_id not in BRANCHES:
        errors["branchId"] = ["Choose New Cairo or Maadi."]
    service_interest = (service_interest or "").strip() or "general-inquiry"
    slugs = {item.id for item in list_published_categories()}
    if service_interest != "general-inquiry" and service_interest not in slugs:
        errors["serviceInterest"] = ["Choose a published service."]
    try:
        message = validate_message(message)
    except ValueError:
        errors["message"] = ["Enter 20 to 2000 characters."]
    if errors:
        raise InquiryRejected(errors)
    return Inquiry.objects.create(
        branch_id=branch_id,
        name=name,
        email=email,
        phone=phone,
        service_interest=service_interest,
        message=message,
        status=Inquiry.Status.NEW,
    )
