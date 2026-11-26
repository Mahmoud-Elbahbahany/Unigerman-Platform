"""Django Admin interface configuration for the catalog app."""

from django import forms
from django.contrib import admin
from django.utils.html import format_html

from catalog.models import Category, Product
from common.validators import validate_document_bytes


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

    @admin.display(description="Has Image", boolean=True)
    def image_status(self, obj: Product) -> bool:
        return obj.has_image

    @admin.display(description="Current Image")
    def image_preview(self, obj: Product) -> str:
        if obj.has_image and obj.image_mime_type:
            import base64

            b64_data = base64.b64encode(obj.image_data).decode("utf-8")
            return format_html(
                '<img src="data:{};base64,{}" style="max-height: 150px; max-width: 200px; border-radius: 4px;" />',
                obj.image_mime_type,
                b64_data,
            )
        return "No image uploaded"
