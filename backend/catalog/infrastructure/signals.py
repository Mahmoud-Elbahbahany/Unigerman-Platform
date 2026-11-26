"""Django model signals for dynamic catalog cache invalidation."""

import logging

from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from catalog.infrastructure.cache import CatalogCacheService
from catalog.models import Category, Product

logger = logging.getLogger(__name__)


@receiver(post_save, sender=Category)
@receiver(post_delete, sender=Category)
@receiver(post_save, sender=Product)
@receiver(post_delete, sender=Product)
def purge_catalog_cache_on_change(sender, instance, **kwargs):
    """Purge all catalog Redis cache keys when categories or products change."""
    logger.info(
        "Catalog model change detected on %s (%s). Purging Redis cache.", sender.__name__, instance
    )
    CatalogCacheService.invalidate_all()
