"""Django models discovery entrypoint for authentication app."""

from authentication.infrastructure.models import AuthToken, User

__all__ = ["User", "AuthToken"]
