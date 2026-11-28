"""Collision-resistant order number generator with Base32 suffix.

Citing:
- specs/007-checkout-order-engine/data-model.md §2.1
- specs/007-checkout-order-engine/research.md §2
- specs/007-checkout-order-engine/plan.md §Task 2
"""

import secrets
from datetime import datetime
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction

from orders.infrastructure.models import Order


class OrderNumberCollisionExhaustedError(Exception):
    """Raised when maximum retry attempts to generate a unique order number are exhausted."""

    pass


class OrderNumberGenerator:
    """Generates human-readable, collision-resistant order numbers formatted as:

    UG-YYYYMMDD-XXXXXXXX
    using Crockford-style Base32 characters (excluding 0, 1, I, O to prevent ambiguity)
    and Cairo local calendar date.
    """

    BASE32_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
    SUFFIX_LENGTH = 8
    CAIRO_TZ = ZoneInfo("Africa/Cairo")
    MAX_ATTEMPTS = 5

    @classmethod
    def generate_candidate(cls, target_dt: datetime | None = None) -> str:
        """Generate a single candidate order number string."""
        if target_dt is None:
            now = datetime.now(cls.CAIRO_TZ)
        else:
            now = target_dt.astimezone(cls.CAIRO_TZ) if target_dt.tzinfo else target_dt

        date_prefix = now.strftime("%Y%m%d")
        suffix = "".join(secrets.choice(cls.BASE32_ALPHABET) for _ in range(cls.SUFFIX_LENGTH))
        return f"UG-{date_prefix}-{suffix}"

    @classmethod
    def generate_unique_order_number(cls, max_attempts: int = MAX_ATTEMPTS) -> str:
        """Generate an order number guaranteed not to exist at query time.

        Raises:
            OrderNumberCollisionExhaustedError: If max_attempts collision checks fail.
        """
        for _ in range(max_attempts):
            candidate = cls.generate_candidate()
            if not Order.objects.filter(order_number=candidate).exists():
                return candidate
        raise OrderNumberCollisionExhaustedError(
            f"Exhausted {max_attempts} attempts generating unique order number."
        )

    @classmethod
    def assign_and_save(cls, order: Order, max_attempts: int = MAX_ATTEMPTS) -> str:
        """Assign an order number and persist the order record within nested savepoints.

        Handles concurrent collision IntegrityErrors transparently by regenerating.

        Raises:
            OrderNumberCollisionExhaustedError: If max_attempts persist attempts fail.
        """
        for _ in range(max_attempts):
            candidate = cls.generate_candidate()
            order.order_number = candidate
            try:
                with transaction.atomic():
                    order.save()
                return candidate
            except IntegrityError as exc:
                # Catch uniqueness collision on order_number and retry
                if "order_number" in str(exc) or "unique" in str(exc).lower():
                    continue
                raise
        raise OrderNumberCollisionExhaustedError(
            f"Exhausted {max_attempts} attempts persisting unique order number."
        )
