"""DRF Serializers for Checkout and Order Engine endpoints.

Citing:
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
- specs/007-checkout-order-engine/data-model.md §4.2
"""

import re

from rest_framework import serializers

EGYPTIAN_PHONE_REGEX = re.compile(r"^(?:\+20|0)?1[0125]\d{8}$")
NAME_REGEX = re.compile(r"^[\w\s'-]{2,50}$", re.UNICODE)


class CheckoutRequestItemSerializer(serializers.Serializer):
    """Line item specification within a checkout submission request."""

    productId = serializers.UUIDField(required=True)
    quantity = serializers.IntegerField(required=True, min_value=1, max_value=10)


class CheckoutRequestSerializer(serializers.Serializer):
    """Checkout payload submitted by student or guest applicant."""

    customerFirstName = serializers.CharField(required=False, min_length=2, max_length=50)
    firstName = serializers.CharField(required=False, min_length=2, max_length=50)
    customerLastName = serializers.CharField(required=False, min_length=2, max_length=50)
    lastName = serializers.CharField(required=False, min_length=2, max_length=50)
    customerEmail = serializers.EmailField(required=False, max_length=254)
    email = serializers.EmailField(required=False, max_length=254)
    customerPhone = serializers.CharField(required=False, max_length=32)
    phone = serializers.CharField(required=False, max_length=32)
    billingAddress = serializers.CharField(required=True, min_length=10)
    billingCountry = serializers.CharField(required=True, max_length=64)
    termsAgreed = serializers.BooleanField(required=True)
    locale = serializers.ChoiceField(choices=["ar", "en"], default="ar", required=False)
    items = CheckoutRequestItemSerializer(many=True, allow_empty=False)

    def validate(self, attrs):
        first_name = attrs.get("customerFirstName") or attrs.get("firstName")
        if not first_name:
            raise serializers.ValidationError({"customerFirstName": "This field is required."})
        attrs["customerFirstName"] = self.validate_customerFirstName(first_name)

        last_name = attrs.get("customerLastName") or attrs.get("lastName")
        if not last_name:
            raise serializers.ValidationError({"customerLastName": "This field is required."})
        attrs["customerLastName"] = self.validate_customerLastName(last_name)

        email = attrs.get("customerEmail") or attrs.get("email")
        if not email:
            raise serializers.ValidationError({"customerEmail": "This field is required."})
        attrs["customerEmail"] = email

        phone = attrs.get("customerPhone") or attrs.get("phone")
        if not phone:
            raise serializers.ValidationError({"customerPhone": "This field is required."})
        attrs["customerPhone"] = self.validate_customerPhone(phone)

        return attrs

    def validate_customerFirstName(self, value: str) -> str:
        trimmed = value.strip()
        if not NAME_REGEX.match(trimmed):
            raise serializers.ValidationError(
                "Invalid first name format (2-50 characters, letters only)."
            )
        return trimmed

    def validate_customerLastName(self, value: str) -> str:
        trimmed = value.strip()
        if not NAME_REGEX.match(trimmed):
            raise serializers.ValidationError(
                "Invalid last name format (2-50 characters, letters only)."
            )
        return trimmed

    def validate_customerPhone(self, value: str) -> str:
        trimmed = value.strip()
        if not EGYPTIAN_PHONE_REGEX.match(trimmed):
            raise serializers.ValidationError(
                "Invalid Egyptian mobile number format (+201xxxxxxxxx or 01xxxxxxxxx)."
            )
        return trimmed

    def validate_billingAddress(self, value: str) -> str:
        trimmed = value.strip()
        if len(trimmed) < 10:
            raise serializers.ValidationError("Billing address must be at least 10 characters.")
        return trimmed

    def validate_billingCountry(self, value: str) -> str:
        trimmed = value.strip()
        if trimmed.lower() != "egypt":
            raise serializers.ValidationError("Only Egypt is supported as billing country.")
        return "Egypt"

    def validate_termsAgreed(self, value: bool) -> bool:
        if value is not True:
            raise serializers.ValidationError(
                "You must affirmatively agree to the terms and refund policy."
            )
        return value

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Cart cannot be empty.")
        return value


class CheckoutResponseSerializer(serializers.Serializer):
    """Response returned upon successful order placement."""

    orderNumber = serializers.CharField()
    paymentUrl = serializers.CharField()
    totalAmountEgp = serializers.CharField()
    guestOrderToken = serializers.CharField(required=False, allow_null=True)


class OrderItemResponseSerializer(serializers.Serializer):
    """Line item representation within an OrderDetailResponse."""

    id = serializers.UUIDField()
    productId = serializers.UUIDField(source="product_id")
    productTitleEn = serializers.CharField(source="product.title_en")
    productTitleAr = serializers.CharField(source="product.title_ar")
    quantity = serializers.IntegerField()
    unitPriceEgp = serializers.SerializerMethodField()
    lineTotalEgp = serializers.SerializerMethodField()

    def get_unitPriceEgp(self, obj) -> str:
        return f"{obj.unit_price_egp:.2f}"

    def get_lineTotalEgp(self, obj) -> str:
        return f"{obj.line_total_egp:.2f}"


class OrderDetailSerializer(serializers.Serializer):
    """Full order invoice detail and status representation."""

    id = serializers.UUIDField()
    orderNumber = serializers.CharField(source="order_number")
    status = serializers.CharField()
    totalAmountEgp = serializers.SerializerMethodField()
    customerFirstName = serializers.CharField(source="customer_first_name")
    customerLastName = serializers.CharField(source="customer_last_name")
    customerEmail = serializers.EmailField(source="customer_email")
    customerPhone = serializers.CharField(source="customer_phone")
    billingAddress = serializers.CharField(source="billing_address")
    billingCountry = serializers.CharField(source="billing_country")
    termsAgreed = serializers.BooleanField(source="terms_agreed")
    createdAt = serializers.DateTimeField(source="created_at")
    paidAt = serializers.DateTimeField(source="paid_at", allow_null=True)
    items = OrderItemResponseSerializer(many=True)

    def get_totalAmountEgp(self, obj) -> str:
        return f"{obj.total_egp:.2f}"
