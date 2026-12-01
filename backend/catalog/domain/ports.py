"""Domain port interfaces for the Catalog bounded context (Constitution Principle VII)."""

from collections.abc import Sequence
from typing import Protocol
from uuid import UUID

from catalog.domain.entities import ProductEntity


class CatalogProductReader(Protocol):
    """Read-only port allowing other bounded contexts (e.g. Orders) to query active products
    without importing Catalog ORM models directly.
    """

    def get_active_by_ids(self, product_ids: Sequence[UUID]) -> list[ProductEntity]:
        """Return active catalog products matching the given UUIDs."""
        ...
