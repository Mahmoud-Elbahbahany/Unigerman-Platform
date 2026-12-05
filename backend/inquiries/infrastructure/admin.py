from django.contrib import admin
from django.core.exceptions import ValidationError
from django.forms import ModelForm

from authentication.application.audit_service import record_audit_log
from authentication.infrastructure.admin_site import staff_admin_site
from common.ip import get_client_ip
from inquiries.domain.inquiry import ALLOWED_TRANSITIONS
from inquiries.infrastructure.models import Inquiry, InstitutionalLead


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


class InstitutionalLeadAdmin(admin.ModelAdmin):
    list_display = ("created_at", "institution", "role", "status", "locale")
    list_filter = ("status", "locale")
    search_fields = ("institution", "role", "audience")
    fields = ("institution", "role", "audience", "intent", "locale", "status", "advisor_notes")

    def save_model(self, request, obj, form, change):
        prev_status = None
        if change and obj.pk:
            prev_status = (
                InstitutionalLead.objects.filter(pk=obj.pk).values_list("status", flat=True).first()
            )
        super().save_model(request, obj, form, change)
        record_audit_log(
            actor=request.user,
            ip_address=get_client_ip(request),
            content_type="inquiries.InstitutionalLead",
            object_id=str(obj.pk),
            object_repr=str(obj),
            action_flag="UPDATE" if change else "CREATE",
            change_message={
                "event": "INSTITUTIONAL_LEAD_UPDATED",
                "status": {"before": prev_status, "after": obj.status},
                "changed_fields": list(form.changed_data),
            },
        )


staff_admin_site.register(InstitutionalLead, InstitutionalLeadAdmin)
