"""Django Admin interface configuration for the catalog app.

Adheres to:
- specs/006-staff-admin-2fa/data-model.md §2.5 (Product pricing)
- FR-017 & RSK-004: Restrict price_egp modifications strictly to SuperAdmins
- Automatic Redis cache invalidation in < 50 ms upon price changes
"""

import logging
import time

from django import forms
from django.contrib import admin, messages
from django.core.exceptions import ValidationError
from django.utils.html import format_html

from authentication.infrastructure.admin_site import staff_admin_site
from authentication.infrastructure.audit import log_admin_mutation
from catalog.infrastructure.cache import CatalogCacheService
from catalog.models import Category, Product
from common.validators import validate_document_bytes

logger = logging.getLogger("unigerman.catalog")


class ProductAdminForm(forms.ModelForm):
    """Custom admin form providing binary file upload into PostgreSQL bytea."""

    image_upload = forms.FileField(
        required=False,
        label="Product Image Upload",
        help_text="JPEG or PNG image file under 5 MB. Stored directly in PostgreSQL bytea.",
    )

    class Meta:
        model = Product
        fields = [
            "slug",
            "category",
            "title_en",
            "title_ar",
            "description_en",
            "description_ar",
            "price_egp",
            "is_active",
        ]

    def clean_image_upload(self):
        uploaded_file = self.cleaned_data.get("image_upload")
        if uploaded_file:
            content = uploaded_file.read()
            try:
                mime_type = validate_document_bytes(content, uploaded_file.name)
            except forms.ValidationError:
                raise
            except Exception as e:
                raise forms.ValidationError(str(e)) from e
            if mime_type not in ["image/jpeg", "image/png"]:
                raise forms.ValidationError("Product images must be JPEG or PNG format.")
            return content, mime_type
        return None

    def save(self, commit=True):
        instance = super().save(commit=False)
        upload_data = self.cleaned_data.get("image_upload")
        if upload_data:
            content, mime_type = upload_data
            instance.image_data = content
            instance.image_mime_type = mime_type
        if commit:
            instance.save()
        return instance


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("id", "name_en", "name_ar", "sort_order")
    search_fields = ("id", "name_en", "name_ar")
    ordering = ("sort_order", "id")

    def has_view_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    def has_change_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    form = ProductAdminForm
    list_display = ("title_en", "category", "price_egp", "image_status", "is_active", "created_at")
    list_filter = ("category", "is_active")
    search_fields = ("title_en", "title_ar", "slug")
    prepopulated_fields = {"slug": ("title_en",)}
    readonly_fields = ("id", "created_at", "image_preview")
    fields = (
        "id",
        "slug",
        "category",
        "title_en",
        "title_ar",
        "description_en",
        "description_ar",
        "price_egp",
        "image_upload",
        "image_preview",
        "is_active",
        "created_at",
    )

    list_select_related = ("category",)

    def get_queryset(self, request):
        return super().get_queryset(request).defer("image_data").select_related("category")

    def has_view_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    def has_change_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    def get_readonly_fields(self, request, obj=None):
        """Restrict price_egp editing to SuperAdmins per RSK-004."""
        readonly = list(super().get_readonly_fields(request, obj))
        if not request.user.is_superuser:
            readonly.append("price_egp")
        return readonly

    def save_model(self, request, obj, form, change):
        """Enforce SuperAdmin price edits and purge Redis cache in < 50 ms upon price change."""
        price_changed = False
        old_price = None

        if change and "price_egp" in form.changed_data:
            if not request.user.is_superuser:
                raise ValidationError("Only SuperAdmins are permitted to modify product prices.")

            orig = Product.objects.get(pk=obj.pk)
            old_price = str(orig.price_egp)
            price_changed = True

        super().save_model(request, obj, form, change)

        if price_changed:
            from django.db import transaction

            def purge_cache_post_commit():
                t0 = time.perf_counter()
                deleted_keys = CatalogCacheService.invalidate_all()
                elapsed_ms = (time.perf_counter() - t0) * 1000
                logger.info(
                    "Purged catalog Redis cache keys (%d keys) in %.2f ms via transaction.on_commit",
                    deleted_keys,
                    elapsed_ms,
                )

            transaction.on_commit(purge_cache_post_commit)

            messages.info(
                request,
                "Product price updated. Redis catalog cache invalidation scheduled on transaction commit.",
            )

            # Record audit entry specifically for price adjustment
            client_ip = request.META.get(
                "HTTP_X_REAL_IP", request.META.get("REMOTE_ADDR", "127.0.0.1")
            )
            log_admin_mutation(
                user=request.user,
                ip_address=client_ip,
                action_flag="UPDATE",
                content_type="catalog.Product",
                object_id=str(obj.id),
                object_repr=f"Product {obj.slug} price updated",
                change_message={
                    "field": "price_egp",
                    "old_value": old_price,
                    "new_value": str(obj.price_egp),
                    "on_commit_cache_invalidation": True,
                },
            )

    @admin.display(description="Has Image", boolean=True)
    def image_status(self, obj: Product) -> bool:
        return obj.has_image

    @admin.display(description="Current Image")
    def image_preview(self, obj: Product) -> str:
        if obj.has_image and obj.image_mime_type:
            import base64

            b64_data = base64.b64encode(obj.image_data).decode("utf-8")
            return format_html(
                '<img src="data:{};base64,{}" style="max-height: 100px; border-radius: 4px;" />',
                obj.image_mime_type,
                b64_data,
            )
        return "No image"


# Register with hardened StaffOTPAdminSite
staff_admin_site.register(Category, CategoryAdmin)
staff_admin_site.register(Product, ProductAdmin)
