"""Domain exceptions for Authentication & Security bounded context.

Free of Django, DRF, and external framework imports per Constitution Principle VII.
"""


class AuthenticationDomainError(Exception):
    """Base domain exception for authentication errors."""


class InvalidCredentialsError(AuthenticationDomainError):
    """Raised when submitted credentials do not match."""


class AccountLockedError(AuthenticationDomainError):
    """Raised when account or IP is throttled due to excessive failed logins."""

    def __init__(self, retry_after_seconds: int = 900):
        super().__init__(f"Too many failed login attempts. Retry after {retry_after_seconds}s.")
        self.retry_after_seconds = retry_after_seconds


class TokenExpiredOrInvalidError(AuthenticationDomainError):
    """Raised when an auth token is expired, invalid, or consumed."""


class EmailAlreadyRegisteredError(AuthenticationDomainError):
    """Raised when attempting to register an email already in use."""


class DocumentQuotaExceededError(AuthenticationDomainError):
    """Raised when student exceeds Document Vault file count (20) or storage (50 MB) quota."""

    def __init__(
        self,
        current_count: int = 20,
        max_quota: int = 20,
        message: str | None = None,
        code: str = "file_count_quota_exceeded",
    ):
        msg = message or f"Document quota exceeded: {current_count}/{max_quota} documents stored."
        super().__init__(msg)
        self.current_count = current_count
        self.max_quota = max_quota
        self.code = code


class DocumentValidationError(AuthenticationDomainError):
    """Raised when uploaded file violates size, magic bytes, or format constraints."""


class DocumentAccessDeniedError(AuthenticationDomainError):
    """Raised when student attempts to access a document they do not own."""


class UnverifiedEmailError(AuthenticationDomainError):
    """Raised when an unverified student attempts a soft-gated action (e.g. checkout or upload)."""


class UserNotFoundError(AuthenticationDomainError):
    """Raised when a specified user identity is not found."""


# Aliases for convenience across layers
EmailAlreadyExistsError = EmailAlreadyRegisteredError
InvalidTokenError = TokenExpiredOrInvalidError
DocumentSizeLimitExceededError = DocumentValidationError
InvalidFileTypeError = DocumentValidationError
