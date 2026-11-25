"""Serializers for common and infrastructure endpoints."""

from rest_framework import serializers


class HealthCheckSerializer(serializers.Serializer):
    """Serializer strictly validating public health status per contracts/health-check.json."""

    status = serializers.ChoiceField(choices=["healthy", "unhealthy"])
    database_connected = serializers.BooleanField()
    redis_connected = serializers.BooleanField()


class MonetaryDecimalField(serializers.DecimalField):
    """Decimal field ensuring monetary values are serialized as exact 2-decimal strings."""

    def __init__(self, **kwargs):
        kwargs.setdefault("max_digits", 10)
        kwargs.setdefault("decimal_places", 2)
        kwargs.setdefault("coerce_to_string", True)
        super().__init__(**kwargs)
