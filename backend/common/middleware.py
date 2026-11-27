"""Common middleware delegating to unified staff IP allowlist security middleware."""

from authentication.infrastructure.middleware import StaffIPDefenseMiddleware

StaffIPAllowlistMiddleware = StaffIPDefenseMiddleware

__all__ = ["StaffIPAllowlistMiddleware"]
