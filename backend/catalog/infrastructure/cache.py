"""Redis cache-aside caching service for the catalog bounded context."""

import logging
from collections.abc import Callable
from typing import Any

from django.core.cache import cache

logger = logging.getLogger(__name__)

CATALOG_CACHE_TTL_SECONDS = 86400  # 24 hours per FR-010


class CatalogCacheService:
    """Service managing Redis cache-aside operations and dynamic invalidation."""

    CATEGORIES_ALL_KEY = "unigerman:catalog:categories:all"
    PRODUCTS_ALL_KEY = "unigerman:catalog:products:all"
    PRODUCT_DETAIL_PREFIX = "unigerman:catalog:products:detail"

    @classmethod
    def get_product_detail_key(cls, slug: str) -> str:
        """Generate predictable cache key for product detail lookup."""
        return f"{cls.PRODUCT_DETAIL_PREFIX}:{slug}"

    @classmethod
    def get_or_set(
        cls,
        key: str,
        callback: Callable[[], Any],
        ttl: int = CATALOG_CACHE_TTL_SECONDS,
    ) -> Any:
        """Retrieve from Redis cache or evaluate callback and cache result.

        Falls back gracefully to direct PostgreSQL querying if Redis fails.
        """
        try:
            cached_val = cache.get(key)
            if cached_val is not None:
                return cached_val
        except Exception as exc:
            logger.warning("Redis cache get error for key '%s': %s. Falling back to DB.", key, exc)
            return callback()

        # Cache miss - evaluate data callback
        data = callback()

        if data is not None:
            try:
                cache.set(key, data, timeout=ttl)
            except Exception as exc:
                logger.warning("Redis cache set error for key '%s': %s", key, exc)

        return data

    @classmethod
    def invalidate_all(cls) -> int:
        """Wildcard pattern purge of all catalog-related Redis cache keys.

        Executes O(1) deletion of primary collections followed by detail key sweep.
        """
        deleted_count = 0
        try:
            # 1. O(1) deletion of known primary collection cache keys
            cache.delete_many([cls.CATEGORIES_ALL_KEY, cls.PRODUCTS_ALL_KEY])
            # 2. Wildcard sweep of any slug-specific detail keys
            raw_client = cache._cache.get_client()
            keys = raw_client.keys("*:unigerman:catalog:*") + raw_client.keys("unigerman:catalog:*")
            if keys:
                deleted_count = raw_client.delete(*keys)
            logger.info("Purged catalog Redis cache keys.")
        except Exception as exc:
            logger.warning("Redis cache invalidation error: %s", exc)
        return deleted_count
