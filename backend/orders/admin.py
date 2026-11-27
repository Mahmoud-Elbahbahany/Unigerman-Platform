"""Django admin discovery alias delegating to orders infrastructure implementation."""

from orders.infrastructure.admin import OrderAdmin, OrderRefundRecordAdmin

__all__ = ["OrderAdmin", "OrderRefundRecordAdmin"]
