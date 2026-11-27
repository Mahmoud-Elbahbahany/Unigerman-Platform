"""Pure domain rules for security tokens.

Citing:
- specs/005-auth-document-vault/plan.md §4 (Clean Architecture Bounded Context)
- Constitution Principle III: 30-minute password reset lifetime, 24-hour verification
- Constitution Principle VII: Domain layer free of Django/ORM/framework imports
"""

import hashlib
from datetime import datetime, timedelta

from authentication.domain.entities import TokenEntity, TokenType
from authentication.domain.exceptions import TokenExpiredOrInvalidError

# Lifetimes in seconds/minutes per Constitution Principle III and FR-011.3 / FR-011.6
PASSWORD_RESET_EXPIRY_MINUTES = 30
SIGNUP_VERIFICATION_EXPIRY_HOURS = 24
EMAIL_CHANGE_EXPIRY_HOURS = 24


def calculate_token_expiry(token_type: TokenType, from_time: datetime) -> datetime:
    """Calculate the expiration datetime for a token based on its domain type."""
    if token_type == TokenType.PASSWORD_RESET:
        return from_time + timedelta(minutes=PASSWORD_RESET_EXPIRY_MINUTES)
    if token_type in (TokenType.SIGNUP_VERIFICATION, TokenType.EMAIL_CHANGE):
        return from_time + timedelta(hours=SIGNUP_VERIFICATION_EXPIRY_HOURS)
    raise ValueError(f"Unknown token type: {token_type}")


def hash_raw_token(raw_token: str) -> str:
    """Compute the SHA-256 digest of a raw token string."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def is_token_valid(token: TokenEntity, current_time: datetime, expected_type: TokenType) -> bool:
    """Determine whether a token entity is unconsumed, unexpired, and matches expected type."""
    if token.is_consumed:
        return False
    if token.token_type != expected_type:
        return False
    return not token.is_expired(current_time)


def validate_token(token: TokenEntity, current_time: datetime, expected_type: TokenType) -> None:
    """Validate token validity, raising TokenExpiredOrInvalidError if invalid."""
    if not is_token_valid(token, current_time, expected_type):
        raise TokenExpiredOrInvalidError("Security token is invalid, expired, or already used.")
