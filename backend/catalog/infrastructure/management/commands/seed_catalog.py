"""Management command seeding 100 standardized educational products and 11 categories."""

import json
from decimal import Decimal
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from catalog.infrastructure.cache import CatalogCacheService
from catalog.models import Category, Product


class Command(BaseCommand):
    help = "Seed 100 educational service products and 11 categories idempotently from project catalog specification."

    def add_arguments(self, parser):
        parser.add_argument(
            "--fixture",
            type=str,
            help="Path to catalog JSON fixture file",
        )

    def handle(self, *args, **options):
        fixture_path = options.get("fixture")
        if not fixture_path:
            candidate = Path(__file__).resolve().parent
            found = None
            for p in [candidate, *candidate.parents]:
                f1 = p / "fixtures" / "catalog_data.json"
                if f1.exists():
                    found = f1
                    break
                f2 = p / "infrastructure" / "fixtures" / "catalog_data.json"
                if f2.exists():
                    found = f2
                    break
            fixture_path = found or (candidate.parents[1] / "fixtures" / "catalog_data.json")
        else:
            fixture_path = Path(fixture_path)

        if not fixture_path.exists():
            self.stderr.write(self.style.ERROR(f"Fixture file not found at {fixture_path}"))
            return

        with open(fixture_path, encoding="utf-8") as f:
            data = json.load(f)

        categories_data = data.get("categories", [])
        products_data = data.get("products", [])

        self.stdout.write(
            f"Seeding {len(categories_data)} categories and {len(products_data)} products..."
        )

        with transaction.atomic():
            # 1. Seed categories (insert missing only per FR-013 & US4/AC3)
            category_objs = {}
            for cat_dict in categories_data:
                category, created = Category.objects.get_or_create(
                    id=cat_dict["id"],
                    defaults={
                        "name_en": cat_dict["name_en"],
                        "name_ar": cat_dict["name_ar"],
                        "sort_order": cat_dict.get("sort_order", 0),
                    },
                )
                category_objs[category.id] = category

            # 2. Seed products (insert missing only per FR-013 & US4/AC3)
            for prod_dict in products_data:
                category = category_objs.get(prod_dict["category_id"])
                if not category:
                    category = Category.objects.get(id=prod_dict["category_id"])

                Product.objects.get_or_create(
                    slug=prod_dict["slug"],
                    defaults={
                        "category": category,
                        "title_en": prod_dict["title_en"],
                        "title_ar": prod_dict["title_ar"],
                        "description_en": prod_dict["description_en"],
                        "description_ar": prod_dict["description_ar"],
                        "price_egp": Decimal(str(prod_dict["price_egp"])),
                        "is_active": prod_dict.get("is_active", True),
                    },
                )

        # 3. Invalidate Redis cache to ensure fresh catalog is served
        CatalogCacheService.invalidate_all()

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully seeded {len(categories_data)} categories and {len(products_data)} products."
            )
        )
