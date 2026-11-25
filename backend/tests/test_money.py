"""Tests for monetary field precision, scale, and string serialization.

Adheres strictly to Constitution Principle I:
- Stores monetary values as NUMERIC(10, 2).
- Serializes currency amounts as strings over the API.
- Rejects floating-point math and IEEE 754 precision loss.
"""

from decimal import Decimal

from django.db import models
from rest_framework import serializers

from common.models import MonetaryFieldMixin
from common.serializers import MonetaryDecimalField


# Test model using MonetaryFieldMixin
class CoursePriceTestModel(MonetaryFieldMixin):
    name = models.CharField(max_length=100)

    class Meta:
        app_label = "common"


class CoursePriceTestSerializer(serializers.ModelSerializer):
    amount = MonetaryDecimalField()

    class Meta:
        model = CoursePriceTestModel
        fields = ["name", "amount"]


def test_monetary_exact_arithmetic():
    """Verify that piasters are never lost in addition or refunds."""
    item1 = Decimal("450.50")
    item2 = Decimal("32800.75")
    total = item1 + item2
    assert total == Decimal("33251.25")

    # Multiplication by quantity
    item_price = Decimal("199.99")
    qty = Decimal("3")
    assert item_price * qty == Decimal("599.97")


def test_monetary_field_configuration():
    """Verify field definition has max_digits=10 and decimal_places=2."""
    field = CoursePriceTestModel._meta.get_field("amount")
    assert field.max_digits == 10
    assert field.decimal_places == 2


def test_monetary_serializer_outputs_string():
    """Verify that serializer outputs exact decimal string, never float."""
    instance = CoursePriceTestModel(name="German A1 Course", amount=Decimal("1250.00"))
    serializer = CoursePriceTestSerializer(instance)

    data = serializer.data
    assert isinstance(data["amount"], str)
    assert data["amount"] == "1250.00"

    instance_piasters = CoursePriceTestModel(name="Translation Fee", amount=Decimal("450.50"))
    serializer_piasters = CoursePriceTestSerializer(instance_piasters)
    assert serializer_piasters.data["amount"] == "450.50"


def test_monetary_serializer_validation():
    """Verify serializer rejects invalid formats and rounds properly according to decimal rules."""
    valid_payload = {"name": "Test Course", "amount": "450.50"}
    serializer = CoursePriceTestSerializer(data=valid_payload)
    assert serializer.is_valid(), serializer.errors
    assert serializer.validated_data["amount"] == Decimal("450.50")

    # Rejects more than 2 decimal places if not rounded
    invalid_decimals = {"name": "Test Course", "amount": "450.555"}
    serializer_invalid = CoursePriceTestSerializer(data=invalid_decimals)
    assert not serializer_invalid.is_valid()
    assert "amount" in serializer_invalid.errors
