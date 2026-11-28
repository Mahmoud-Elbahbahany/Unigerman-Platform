"""DRF Views for Checkout and Order Engine endpoints.

Citing:
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
- specs/007-checkout-order-engine/spec.md (US1, US2, US3, US4)
- specs/007-checkout-order-engine/tasks.md (T012, T020, T025)
"""

import logging

from django.core.exceptions import ValidationError
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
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
from orders.infrastructure.serializers import (
    CheckoutRequestSerializer,
    CheckoutResponseSerializer,
    OrderDetailSerializer,
)

logger = logging.getLogger(__name__)


class CheckoutAnonRateThrottle(AnonRateThrottle):
    """Restricts unauthenticated checkout submissions to 5 requests/minute per IP

    per Non-Functional Requirements, STRIDE TM-001, and plan.md §3.1.
    """

    scope = "checkout_anon"
    rate = "5/min"


class CheckoutView(APIView):
    """Processes checkout submission, enforces server-side price recalculation,

    persists order inside an atomic transaction, and returns 201 Created.
    """

    permission_classes = [AllowAny]
    throttle_classes = [CheckoutAnonRateThrottle]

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
            )
        except (ValidationError, ProductNotAvailableError) as exc:
            return Response(
                {"error": str(exc)},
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

    Requires authentication by the owning student or a verified signed guest token.
    """

    permission_classes = [AllowAny]

    def get(self, request, orderNumber: str, *args, **kwargs):
        guest_token = request.headers.get("X-Guest-Order-Token") or request.query_params.get(
            "token"
        )
        query_service = OrderQueryService()

        try:
            order = query_service.get_order(
                order_number=orderNumber,
                user=request.user,
                guest_token=guest_token,
            )
        except OrderNotFoundError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except OrderAccessUnauthorizedError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except OrderAccessForbiddenError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)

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
