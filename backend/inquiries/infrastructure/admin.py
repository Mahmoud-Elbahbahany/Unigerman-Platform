from django.contrib import admin
from django.core.exceptions import ValidationError
from django.forms import ModelForm

from authentication.infrastructure.admin_site import staff_admin_site
from inquiries.domain.inquiry import ALLOWED_TRANSITIONS
from inquiries.infrastructure.models import Inquiry


class InquiryAdminForm(ModelForm):
    class Meta:
        model = Inquiry
        fields = "__all__"

    def clean_status(self):
        new_status = self.cleaned_data["status"]
        if self.instance.pk:
            current = Inquiry.objects.get(pk=self.instance.pk).status
            if new_status != current and ALLOWED_TRANSITIONS.get(current) != new_status:
                raise ValidationError("Status can only move from new to contacted, then to closed.")
        return new_status


class InquiryAdmin(admin.ModelAdmin):
    form = InquiryAdminForm
    list_display = ("created_at", "branch_id", "name", "email", "status")
    list_filter = ("branch_id", "status")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_readonly_fields(self, request, obj=None):
        names = [field.name for field in self.model._meta.fields]
        if obj is None or obj.status == "closed":
            return names
        return [name for name in names if name != "status"]


staff_admin_site.register(Inquiry, InquiryAdmin)
