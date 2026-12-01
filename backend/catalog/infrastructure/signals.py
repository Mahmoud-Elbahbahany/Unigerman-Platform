"""Django model signals for dynamic catalog cache invalidation."""

import logging

from django.db import transaction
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
    """Invalidate catalog cache only after the DB transaction commits (MED-05)."""
    logger.info(
        "Catalog model change detected on %s (%s). Scheduling post-commit cache invalidation.",
        sender.__name__,
        instance,
    )
    transaction.on_commit(CatalogCacheService.invalidate_all)
