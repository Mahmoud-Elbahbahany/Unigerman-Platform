"""Django management command discovery alias delegating to authentication infrastructure implementation."""

from authentication.infrastructure.management.commands.reset_totp_device import Command

__all__ = ["Command"]
