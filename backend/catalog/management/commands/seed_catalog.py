"""Django management command discovery alias delegating to catalog infrastructure implementation."""

from catalog.infrastructure.management.commands.seed_catalog import Command

__all__ = ["Command"]
