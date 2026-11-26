"""Automated verification test for the seed_catalog management command."""

from decimal import Decimal

import pytest
from django.core.management import call_command

from catalog.models import Category, Product


@pytest.mark.django_db
class TestSeedCatalogCommand:
    def test_seed_catalog_loads_11_categories_and_100_products_idempotently(self):
        # 1. First execution
        call_command("seed_catalog")

        assert Category.objects.count() == 11
        assert Product.objects.count() == 100

        # Verify price bands
        min_price = min(p.price_egp for p in Product.objects.all())
        max_price = max(p.price_egp for p in Product.objects.all())

        assert min_price == Decimal("450.00")
        assert max_price == Decimal("45500.00")

        # Verify all products have has_image = False upon initial seed
        assert all(p.image_data is None for p in Product.objects.all())

        # Verify exact 2 decimal places on all products
        for p in Product.objects.all():
            assert p.price_egp.as_tuple().exponent == -2
            assert p.is_active is True
            assert p.category is not None

        # 2. Mutate an existing product to verify non-destructive re-seeding per FR-013 & US4/AC3
        prod = Product.objects.get(slug="complete-language-support-program")
        prod.price_egp = Decimal("39999.00")
        prod.title_en = "Staff Custom Modified Title"
        prod.is_active = False
        prod.save()

        # 3. Idempotency check: execute a second time
        call_command("seed_catalog")

        assert Category.objects.count() == 11
        assert Product.objects.count() == 100

        # Verify existing product price, title, and active flag were NOT overwritten
        prod.refresh_from_db()
        assert prod.price_egp == Decimal("39999.00")
        assert prod.title_en == "Staff Custom Modified Title"
        assert prod.is_active is False
