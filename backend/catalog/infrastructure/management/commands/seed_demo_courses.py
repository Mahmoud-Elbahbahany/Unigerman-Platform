"""Upsert the 28 UniGerman demo courses by slug."""

import json
from decimal import Decimal
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from catalog.infrastructure.cache import CatalogCacheService
from catalog.models import Category, Product


class Command(BaseCommand):
    help = (
        "Store the demo catalog courses, updating title, description, and price to the demo values."
    )

    def handle(self, *args, **options):
        fixture = Path(__file__).resolve().parents[2] / "fixtures" / "demo_products.json"
        rows = json.loads(fixture.read_text(encoding="utf-8"))["products"]
        created = 0
        updated = 0
        with transaction.atomic():
            for row in rows:
                category = Category.objects.get(id=row["category_id"])
                _, was_created = Product.objects.update_or_create(
                    slug=row["slug"],
                    defaults={
                        "category": category,
                        "title_en": row["title_en"],
                        "title_ar": row["title_ar"],
                        "description_en": row["description_en"],
                        "description_ar": row["description_ar"],
                        "price_egp": Decimal(row["price_egp"]),
                        "is_active": True,
                    },
                )
                created += int(was_created)
                updated += int(not was_created)
        CatalogCacheService.invalidate_all()
        self.stdout.write(
            self.style.SUCCESS(f"Demo courses stored. created={created} updated={updated}")
        )
