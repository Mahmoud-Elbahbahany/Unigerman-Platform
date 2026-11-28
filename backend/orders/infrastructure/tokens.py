"""Guest order access token service using HMAC-SHA256 with TimestampSigner.

Citing:
- specs/007-checkout-order-engine/data-model.md §4.1
- specs/007-checkout-order-engine/plan.md §User Story 4
"""

from typing import Any

from django.core.signing import BadSignature, SignatureExpired, TimestampSigner


class GuestOrderTokenService:
    """Provides stateless 24-hour cryptographic signing and verification for guest orders."""

    SALT = "orders.guest_access"
    DEFAULT_MAX_AGE_SECONDS = 86400  # 24 hours (86,400 seconds)

    def __init__(self, salt: str | None = None):
        self._salt = salt or self.SALT
        self._signer = TimestampSigner(salt=self._salt)

    def generate_token(self, order_number: str, email: str) -> str:
        """Sign order_number and email into a URL-safe signed token string."""
        payload = {
            "order_number": order_number,
            "email": email,
        }
        return self._signer.sign_object(payload)

    def unsign_token(self, token: str, max_age: int = DEFAULT_MAX_AGE_SECONDS) -> dict[str, Any]:
        """Decode and verify token payload.

        Raises:
            SignatureExpired: If token timestamp is older than max_age.
            BadSignature: If token signature is invalid, corrupt, or tampered.
        """
        return self._signer.unsign_object(token, max_age=max_age)

    def verify_token(
        self, token: str, order_number: str, max_age: int = DEFAULT_MAX_AGE_SECONDS
    ) -> bool:
        """Verify that the token is cryptographically authentic, unexpired, and matches order_number."""
        if not token or not order_number:
            return False
        try:
            payload = self.unsign_token(token, max_age=max_age)
            return payload.get("order_number") == order_number
        except (BadSignature, SignatureExpired, Exception):
            return False
