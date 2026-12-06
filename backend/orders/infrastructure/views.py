"""DRF Views for Checkout and Order Engine endpoints.

Citing:
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
- specs/007-checkout-order-engine/spec.md (US1, US2, US3, US4)
- specs/007-checkout-order-engine/tasks.md (T012, T020, T025)
"""

import logging
from datetime import UTC

from django.core.exceptions import ValidationError
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from orders.application.cancellation_service import (
    InvalidOrderStateTransitionError,
    OrderCancellationService,
)
from orders.application.checkout_service import CheckoutService, ProductNotAvailableError
from orders.application.order_number_generator import OrderNumberCollisionExhaustedError
from orders.application.order_query_service import (
    OrderAccessForbiddenError,
    OrderAccessUnauthorizedError,
    OrderNotFoundError,
    OrderQueryService,
)
from orders.application.payment_availability import PaymentNotConfiguredError
from orders.infrastructure.serializers import (
    CheckoutRequestSerializer,
    CheckoutResponseSerializer,
    OrderDetailSerializer,
)

logger = logging.getLogger(__name__)

_SAFE_CHECKOUT_ERRORS = frozenset(
    {
        "You must affirmatively agree to the terms and refund policy.",
        "Only Egypt is supported as billing country.",
        "Cart cannot be empty.",
        "Quantity must be between 1 and 10.",
    }
)


def checkout_error_message(exc: ValidationError) -> str:
    """Return a known checkout rule, or a generic message for anything else."""
    for message in getattr(exc, "messages", []) or [str(exc)]:
        if message in _SAFE_CHECKOUT_ERRORS:
            return message
    return "Validation failed."


class CheckoutView(APIView):
    """Processes checkout submission, enforces server-side price recalculation,

    persists order inside an atomic transaction, and returns 201 Created.
    Requires an authenticated session (Constitution v2.3.0 / FR-004, FR-005).
    """

    permission_classes = [IsAuthenticated]

    def get_authenticate_header(self, request):
        return "Session"

    def post(self, request, *args, **kwargs):
        serializer = CheckoutRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Validation failed", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        validated_data = serializer.validated_data
        checkout_service = CheckoutService()

        try:
            result = checkout_service.process_checkout(
                customer_first_name=validated_data["customerFirstName"],
                customer_last_name=validated_data["customerLastName"],
                customer_email=validated_data["customerEmail"],
                customer_phone=validated_data["customerPhone"],
                billing_address=validated_data["billingAddress"],
                billing_country=validated_data["billingCountry"],
                terms_agreed=validated_data["termsAgreed"],
                items_data=validated_data["items"],
                user=request.user,
                locale=validated_data.get("locale", "ar"),
            )
        except PaymentNotConfiguredError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except ProductNotAvailableError:
            return Response(
                {"error": "One or more products are not available."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except ValidationError as exc:
            return Response(
                {"error": checkout_error_message(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except OrderNumberCollisionExhaustedError as exc:
            logger.error("Order number collision limit reached: %s", exc)
            return Response(
                {"error": "Failed to generate unique order number. Please try again."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except Exception as exc:
            logger.exception("Unexpected error processing checkout: %s", exc)
            return Response(
                {"error": "An internal error occurred while processing checkout."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        response_serializer = CheckoutResponseSerializer(data=result)
        response_serializer.is_valid(raise_exception=True)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class OrderDetailView(APIView):
    """Retrieves full invoice details and lifecycle status of an order.

    Requires authentication by the owning student or staff (Constitution v2.3.0 / FR-004, FR-005).
    """

    permission_classes = [IsAuthenticated]

    def get_authenticate_header(self, request):
        return "Session"

    def get(self, request, orderNumber: str, *args, **kwargs):
        query_service = OrderQueryService()

        try:
            order = query_service.get_order(
                order_number=orderNumber,
                user=request.user,
            )
        except (OrderNotFoundError, OrderAccessUnauthorizedError, OrderAccessForbiddenError):
            # Uniform 404 prevents order-number enumeration
            return Response({"error": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = OrderDetailSerializer(order)
        return Response(serializer.data, status=status.HTTP_200_OK)


class OrderCancelView(APIView):
    """Enables self-service cancellation of unpaid (Pending_Payment) orders.

    Strictly restricted to authenticated students (owning student or staff)
    per spec.md FR-007.11 and contracts/checkout-api.yaml.
    """

    permission_classes = [IsAuthenticated]

    def get_authenticate_header(self, request):
        return "Session"

    def post(self, request, orderNumber: str, *args, **kwargs):
        cancellation_service = OrderCancellationService()

        try:
            order = cancellation_service.cancel_order(
                order_number=orderNumber,
                user=request.user,
            )
        except OrderNotFoundError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except OrderAccessUnauthorizedError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except OrderAccessForbiddenError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except InvalidOrderStateTransitionError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            {
                "orderNumber": order.order_number,
                "status": order.status,
                "message": "Order successfully cancelled.",
            },
            status=status.HTTP_200_OK,
        )


class OrderPaymentRetryView(APIView):
    """Enables retrieval or refreshing of Paymob Unified Checkout portal URL

    for unpaid orders in Pending_Payment per contracts/payment-api.yaml.
    Requires an authenticated session (Constitution v2.3.0 / FR-004, FR-005).
    """

    permission_classes = [IsAuthenticated]

    def get_authenticate_header(self, request):
        return "Session"

    def post(self, request, orderNumber: str, *args, **kwargs):
        query_service = OrderQueryService()

        try:
            order = query_service.get_order(
                order_number=orderNumber,
                user=request.user,
            )
        except OrderNotFoundError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except OrderAccessUnauthorizedError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except OrderAccessForbiddenError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)

        from orders.infrastructure.models import Order

        if order.status != Order.Status.PENDING_PAYMENT:
            return Response(
                {
                    "error": f"Order {orderNumber} is not awaiting payment (current status: {order.status})."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        from orders.infrastructure.gateways.factory import PaymentGatewayFactory

        gateway = PaymentGatewayFactory.get_gateway()
        payment_result = gateway.create_intention(order)
        if payment_result.intention_id:
            order.payment_intention_id = payment_result.intention_id
            order.save(update_fields=["payment_intention_id"])

        payment_url = payment_result.checkout_url or ""

        return Response(
            {
                "orderNumber": order.order_number,
                "paymentUrl": payment_url,
                "totalAmountEgp": f"{order.total_egp:.2f}",
            },
            status=status.HTTP_200_OK,
        )


class SimulateDevPaymentView(APIView):
    """Marks an owned pending order paid. Available only while DEBUG is true."""

    permission_classes = [IsAuthenticated]

    def post(self, request, orderNumber: str, *args, **kwargs):
        from django.conf import settings

        if not settings.DEBUG:
            return Response({"error": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        from django.utils import timezone

        from orders.infrastructure.models import Order, PaymentTransaction

        query_service = OrderQueryService()
        try:
            order = query_service.get_order(order_number=orderNumber, user=request.user)
        except (OrderNotFoundError, OrderAccessUnauthorizedError, OrderAccessForbiddenError):
            return Response({"error": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        if order.status != Order.Status.PENDING_PAYMENT:
            return Response(
                {"error": "Order is not awaiting payment."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order.status = Order.Status.PAID
        order.paid_at = timezone.now()
        order.save(update_fields=["status", "paid_at"])
        PaymentTransaction.objects.create(
            order=order,
            gateway_provider="DEV",
            gateway_transaction_id=f"dev-sim-{order.order_number}",
            amount_egp=order.total_egp,
            amount_cents=int(order.total_egp * 100),
            currency="EGP",
            payment_method=PaymentTransaction.PaymentMethod.CARD,
            masked_pan="dev",
            status=PaymentTransaction.Status.SUCCESS,
            is_refund=False,
            raw_payload={"source": "dev-simulate"},
        )
        return Response(
            {"orderNumber": order.order_number, "status": order.status},
            status=status.HTTP_200_OK,
        )


class PaymobWebhookView(APIView):
    """Handles asynchronous callbacks from Paymob.

    Secured via HMAC-SHA512 verification against PAYMOB_HMAC_SECRET.
    Achieves < 50ms SLA by delegating background actions to Celery tasks.
    Citing contracts/payment-api.yaml and plan.md §1.2.
    """

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        # 1. Multi-source HMAC extraction
        hmac_sig = (
            request.query_params.get("hmac")
            or request.headers.get("X-Paymob-Hmac")
            or (
                request.data.get("obj", {}).get("data", {}).get("hmac")
                if isinstance(request.data, dict)
                else None
            )
            or (request.data.get("hmac") if isinstance(request.data, dict) else None)
        )

        if not hmac_sig:
            return Response(
                {"error": "Missing HMAC signature in request query, headers, or body."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        payload = request.data

        # 2. Cryptographic signature check
        from orders.infrastructure.gateways.paymob import PaymobGateway

        gateway = PaymobGateway()
        if not gateway.verify_webhook(payload, str(hmac_sig)):
            return Response(
                {"error": "Invalid HMAC signature."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        data = payload.get("obj", payload) if isinstance(payload, dict) else {}

        # 3. Require a parseable timestamp inside 24 hours (replay prevention)
        from datetime import datetime, timedelta

        created_at_str = data.get("created_at") if isinstance(data, dict) else None
        if not created_at_str:
            return Response(
                {"error": "Webhook payload is missing created_at."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            parsed_time = datetime.fromisoformat(str(created_at_str).replace("Z", "+00:00"))
            if parsed_time.tzinfo is None:
                parsed_time = parsed_time.replace(tzinfo=UTC)
        except (ValueError, TypeError):
            return Response(
                {"error": "Webhook payload created_at is not a valid timestamp."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        now = datetime.now(UTC)
        if parsed_time - now > timedelta(minutes=5):
            return Response(
                {"error": "Webhook payload created_at is in the future."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if now - parsed_time > timedelta(hours=24):
            return Response(
                {"error": "Webhook payload expired (> 24 hours old)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 4. Process transaction idempotently
        from orders.application.payment_service import (
            OrderNotFoundError as PaymentOrderNotFoundError,
        )
        from orders.application.payment_service import (
            PaymentService,
            PriceTamperingError,
        )

        service = PaymentService(gateway=gateway)
        try:
            _ok, msg, tx_id = service.process_webhook(payload)
        except PriceTamperingError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except PaymentOrderNotFoundError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except Exception as exc:
            logger.exception("Unexpected error processing Paymob webhook: %s", exc)
            return Response(
                {"error": "Internal error processing payment transaction."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {"status": "success", "transactionId": tx_id, "message": msg},
            status=status.HTTP_200_OK,
        )
