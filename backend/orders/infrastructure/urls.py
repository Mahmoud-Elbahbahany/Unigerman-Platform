"""URL routing for orders and checkout subsystem.

Citing specs/007-checkout-order-engine/contracts/checkout-api.yaml.
"""

from django.urls import path

from orders.infrastructure.views import (
    CheckoutView,
    OrderCancelView,
    OrderDetailView,
    OrderPaymentRetryView,
    PaymobWebhookView,
    SimulateDevPaymentView,
)

app_name = "orders"

urlpatterns = [
    path("checkout/", CheckoutView.as_view(), name="checkout"),
    path("orders/<str:orderNumber>/", OrderDetailView.as_view(), name="order-detail"),
    path("orders/<str:orderNumber>/cancel/", OrderCancelView.as_view(), name="order-cancel"),
    path("orders/<str:orderNumber>/pay/", OrderPaymentRetryView.as_view(), name="order-pay"),
    path(
        "orders/<str:orderNumber>/simulate-payment/",
        SimulateDevPaymentView.as_view(),
        name="order-simulate-payment",
    ),
    path("webhooks/paymob/", PaymobWebhookView.as_view(), name="paymob-webhook"),
]
