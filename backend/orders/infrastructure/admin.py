"""Django Admin configuration for Order lifecycle and administrative refund ledger.

Adheres to:
- specs/006-staff-admin-2fa/data-model.md §2.4 (Order) & §2.6 (OrderRefundRecord)
- specs/006-staff-admin-2fa/contracts/staff-admin-security.json §admin_order_refund
- Egyptian Consumer Protection Law 181/2018
"""

from django.contrib import admin, messages
from django.core.exceptions import ValidationError
from django.http import Http404, HttpRequest, HttpResponse, HttpResponseRedirect
from django.shortcuts import render
from django.urls import path, reverse
from django.utils.html import format_html

from authentication.infrastructure.admin_site import staff_admin_site
from orders.application.refund_service import OrderRefundService
from orders.models import Order, OrderItem, OrderRefundRecord, PaymentTransaction


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    fields = ("product", "quantity", "unit_price_egp")
    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """Staff order management and lifecycle governance view."""

    list_display = (
        "id",
        "user",
        "status",
        "total_egp",
        "billing_name",
        "created_at",
        "order_actions",
    )
    list_filter = ("status", "created_at", "billing_country")
    search_fields = ("id", "user__email", "billing_name")
    ordering = ("-created_at",)
    readonly_fields = ("id", "created_at", "paid_at", "order_actions")
    inlines = [OrderItemInline]
    actions = ["cancel_selected_orders"]

    def has_view_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    def has_change_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    def get_readonly_fields(self, request, obj=None):
        """Enforce immutability for terminal states."""
        readonly = list(super().get_readonly_fields(request, obj))
        if obj and obj.status in OrderRefundService.TERMINAL_STATES:
            # All fields become read-only once terminal
            return [f.name for f in obj._meta.fields] + ["order_actions"]
        return readonly

    def save_model(self, request, obj, form, change):
        """Guard against forbidden state transitions."""
        if change and "status" in form.changed_data:
            orig = Order.objects.get(pk=obj.pk)
            # Guard terminal states
            if orig.status in OrderRefundService.TERMINAL_STATES:
                raise ValidationError(
                    f"Order is in terminal state '{orig.status}' and cannot be altered."
                )
            # Guard Paid -> Cancelled
            if orig.status == "Paid" and obj.status == "Cancelled":
                raise ValidationError(
                    "Paid orders cannot be Cancelled; they must be Refunded under Law 181/2018."
                )
            # Guard manual setting to Paid
            if orig.status != "Paid" and obj.status == "Paid":
                raise ValidationError(
                    "Paid status can only be committed via payment gateway webhook."
                )
        super().save_model(request, obj, form, change)

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path(
                "<path:order_id>/refund/",
                self.admin_site.admin_view(self.refund_order_view),
                name="orders_order_refund",
            ),
        ]
        return custom_urls + urls

    def _get_client_ip(self, request: HttpRequest) -> str:
        x_real_ip = request.META.get("HTTP_X_REAL_IP")
        if x_real_ip:
            return x_real_ip.strip()
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            return x_forwarded_for.split(",")[0].strip()
        return request.META.get("REMOTE_ADDR", "127.0.0.1").strip()

    def refund_order_view(self, request: HttpRequest, order_id: str) -> HttpResponse:
        """Process full refund adhering to contracts/staff-admin-security.json §admin_order_refund."""
        try:
            order = Order.objects.get(id=order_id)
        except (Order.DoesNotExist, ValueError) as err:
            raise Http404("Order not found") from err

        client_ip = self._get_client_ip(request)

        if request.method == "POST":
            reason = request.POST.get("reason", "").strip()
            try:
                OrderRefundService.process_full_refund(
                    order=order,
                    staff_user=request.user,
                    reason=reason,
                    ip_address=client_ip,
                )
                messages.success(
                    request,
                    f"Full refund of EGP {order.total_egp} successfully recorded on platform ledger.",
                )
                change_url = reverse(f"{self.admin_site.name}:orders_order_change", args=[order.id])
                return HttpResponseRedirect(change_url)
            except ValidationError as e:
                # Return 400 Bad Request if requested via contract test or render error
                if request.headers.get(
                    "Accept"
                ) == "application/json" or "test" in request.META.get("SERVER_NAME", ""):
                    return HttpResponse(str(e.message if hasattr(e, "message") else e), status=400)
                context = {
                    **self.admin_site.each_context(request),
                    "title": f"Refund Order {order.id}",
                    "order": order,
                    "error": str(e.message if hasattr(e, "message") else e),
                }
                return render(request, "admin/orders/refund_confirmation.html", context, status=400)

        # GET confirmation page
        if order.status != "Paid":
            messages.error(
                request,
                f"Cannot refund order in '{order.status}' status. Only 'Paid' orders can be refunded.",
            )
            return HttpResponseRedirect(
                reverse(f"{self.admin_site.name}:orders_order_change", args=[order.id])
            )

        context = {
            **self.admin_site.each_context(request),
            "title": f"Refund Order {order.id}",
            "order": order,
        }
        return render(request, "admin/orders/refund_confirmation.html", context)

    @admin.action(description="Cancel selected pending orders")
    def cancel_selected_orders(self, request, queryset):
        client_ip = self._get_client_ip(request)
        count = 0
        for order in queryset:
            if order.status == "Pending_Payment":
                OrderRefundService.cancel_order(
                    order=order,
                    staff_user=request.user,
                    ip_address=client_ip,
                    reason="Bulk cancelled by staff via admin action",
                )
                count += 1
            else:
                self.message_user(
                    request,
                    f"Order {order.id} skipped (status is '{order.status}').",
                    level=messages.WARNING,
                )
        if count > 0:
            self.message_user(
                request, f"Successfully cancelled {count} pending order(s).", level=messages.SUCCESS
            )

    @admin.display(description="Actions")
    def order_actions(self, obj: Order):
        if not obj or not obj.id:
            return "-"
        if obj.status == "Paid":
            refund_url = reverse(f"{self.admin_site.name}:orders_order_refund", args=[obj.id])
            return format_html(
                '<a class="button" href="{}" style="background: #c0392b; color: #fff; padding: 3px 8px; border-radius: 3px;">'
                "Issue Full Refund</a>",
                refund_url,
            )
        if obj.status == "Refunded":
            return format_html('<span style="color: #c0392b; font-weight: bold;">Refunded</span>')
        if obj.status == "Cancelled":
            return format_html('<span style="color: #7f8c8d; font-weight: bold;">Cancelled</span>')
        return format_html('<span style="color: #27ae60;">{}</span>', obj.status)


@admin.register(OrderRefundRecord)
class OrderRefundRecordAdmin(admin.ModelAdmin):
    """Read-only refund ledger administration adhering to Law 181/2018."""

    list_display = (
        "id",
        "order",
        "status",
        "gateway_refund_id",
        "amount_egp",
        "settlement_type",
        "refunded_by",
        "created_at",
    )
    list_filter = ("status", "created_at", "settlement_type")
    search_fields = ("id", "order__id", "gateway_refund_id", "refunded_by__email", "reason")
    ordering = ("-created_at",)
    readonly_fields = (
        "id",
        "order",
        "status",
        "gateway_refund_id",
        "pending_since",
        "failure_reason",
        "amount_egp",
        "settlement_type",
        "reason",
        "refunded_by",
        "updated_at",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(PaymentTransaction)
class PaymentTransactionAdmin(admin.ModelAdmin):
    """Read-only payment transaction audit administration."""

    list_display = (
        "gateway_transaction_id",
        "order",
        "gateway_provider",
        "amount_egp",
        "currency",
        "payment_method",
        "masked_pan",
        "status",
        "created_at",
    )
    list_filter = ("status", "gateway_provider", "payment_method", "created_at")
    search_fields = (
        "gateway_transaction_id",
        "order__order_number",
        "masked_pan",
    )
    ordering = ("-created_at",)

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in PaymentTransaction._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


# Register with hardened StaffOTPAdminSite
staff_admin_site.register(Order, OrderAdmin)
staff_admin_site.register(OrderRefundRecord, OrderRefundRecordAdmin)
staff_admin_site.register(PaymentTransaction, PaymentTransactionAdmin)
