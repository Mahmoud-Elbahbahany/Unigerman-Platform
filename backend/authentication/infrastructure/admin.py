"""Admin interface for authentication, student application dossier, and immutable audit logging.

Adheres to:
- specs/006-staff-admin-2fa/data-model.md §2.1 (User), §2.3 (AuditLogEntry), §2.4 (Order)
- FR-015: Student admissions dossier with profile, order history, and document preview/download
- FR-017: Immutable administrative audit trail (no add/change/delete permitted)
"""

from django.contrib import admin
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils.html import format_html

from authentication.infrastructure.admin_site import staff_admin_site
from authentication.models import AuditLogEntry
from common.models import DocumentVaultRecord
from orders.models import Order

User = get_user_model()


class OrderInline(admin.TabularInline):
    """Read-only inline showing student order history within the dossier."""

    model = Order
    extra = 0
    can_delete = False
    fields = ("id", "status", "total_egp", "billing_name", "billing_country", "created_at")
    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_view_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)


class DocumentVaultRecordInline(admin.TabularInline):
    """Read-only inline showing student uploaded documents with preview and download links."""

    model = DocumentVaultRecord
    extra = 0
    can_delete = False
    fields = (
        "document_type",
        "filename",
        "mime_type",
        "file_size_bytes",
        "uploaded_at",
        "document_actions",
    )
    readonly_fields = fields
    exclude = ("file_data",)

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_view_permission(self, request, obj=None):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    @admin.display(description="Streaming Actions")
    def document_actions(self, obj: DocumentVaultRecord):
        if not obj or not obj.id:
            return "-"
        preview_url = reverse(
            f"{self.admin_site.name}:common_documentvaultrecord_preview", args=[obj.id]
        )
        download_url = reverse(
            f"{self.admin_site.name}:common_documentvaultrecord_download", args=[obj.id]
        )
        return format_html(
            '<a href="{}" target="_blank" style="margin-right: 8px;">Preview</a> '
            '<a href="{}">Download</a>',
            preview_url,
            download_url,
        )


@admin.register(User)
class UserDossierAdmin(admin.ModelAdmin):
    """Staff admissions dossier and identity administration view."""

    list_display = (
        "email",
        "phone",
        "is_email_verified",
        "is_staff",
        "is_totp_enabled",
        "is_active",
        "date_joined",
    )
    list_filter = ("is_staff", "is_superuser", "is_email_verified", "is_totp_enabled", "is_active")
    search_fields = ("email", "phone")
    ordering = ("-date_joined",)
    readonly_fields = (
        "id",
        "date_joined",
        "dossier_reviewed_at",
        "dossier_reviewed_by",
        "dossier_order_summary",
        "dossier_document_summary",
    )
    actions = ["mark_dossier_reviewed"]

    @admin.action(description="Mark selected student dossiers as reviewed (Dossier Review Mark)")
    def mark_dossier_reviewed(self, request, queryset):
        from django.utils import timezone

        from common.ip import get_client_ip

        now = timezone.now()
        ip_address = get_client_ip(request)
        updated = 0
        for student in queryset:
            student.dossier_reviewed_at = now
            student.dossier_reviewed_by = request.user
            student.save(update_fields=["dossier_reviewed_at", "dossier_reviewed_by"])
            AuditLogEntry.objects.create(
                user=request.user if request.user.is_authenticated else None,
                user_email=getattr(request.user, "email", "system@unigerman.local"),
                ip_address=ip_address,
                content_type="authentication.User",
                object_id=str(student.pk),
                object_repr=str(student)[:255],
                action_flag="UPDATE",
                change_message={
                    "event": "DOSSIER_REVIEWED",
                    "dossier_reviewed_at": timezone.localtime(now).isoformat(),
                },
            )
            updated += 1
        self.message_user(request, f"Marked {updated} student dossier(s) as reviewed.")

    inlines = [OrderInline, DocumentVaultRecordInline]

    fieldsets = (
        (
            "Applicant Profile & Identity",
            {
                "fields": (
                    "id",
                    "email",
                    "phone",
                    "is_email_verified",
                    "is_active",
                    "date_joined",
                )
            },
        ),
        (
            "Staff Privileges & Two-Factor Authentication",
            {
                "fields": (
                    "is_staff",
                    "is_superuser",
                    "is_totp_enabled",
                )
            },
        ),
        (
            "Admissions Dossier Quick Summary",
            {
                "fields": (
                    "dossier_order_summary",
                    "dossier_document_summary",
                )
            },
        ),
    )

    @admin.display(description="Total Orders Placed")
    def dossier_order_summary(self, obj: User):
        if not obj or not obj.id:
            return "0 orders"
        count = Order.objects.filter(user=obj).count()
        return f"{count} orders recorded on platform ledger"

    @admin.display(description="Uploaded Verification Documents")
    def dossier_document_summary(self, obj: User):
        if not obj or not obj.id:
            return "0 documents"
        count = DocumentVaultRecord.objects.filter(user=obj).count()
        return f"{count} documents stored in encrypted PostgreSQL vault"

    def get_readonly_fields(self, request, obj=None):
        """Restrict privilege-escalation fields to superusers only (CRIT-02)."""
        readonly = list(super().get_readonly_fields(request, obj))
        if not request.user.is_superuser:
            for field in (
                "is_staff",
                "is_superuser",
                "is_totp_enabled",
                "groups",
                "user_permissions",
            ):
                if field not in readonly:
                    readonly.append(field)
        return tuple(readonly)

    def has_view_permission(self, request, obj=None):
        """Staff advisors and superusers have permission to inspect dossiers."""
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    def has_change_permission(self, request, obj=None):
        """Staff advisors may update student details, but cannot edit superuser accounts."""
        if not (request.user.is_active and (request.user.is_staff or request.user.is_superuser)):
            return False
        return not (obj is not None and obj.is_superuser and not request.user.is_superuser)

    def has_delete_permission(self, request, obj=None):
        """Non-superusers cannot delete superuser accounts."""
        if not request.user.is_superuser and obj is not None and obj.is_superuser:
            return False
        return super().has_delete_permission(request, obj=obj)


@admin.register(AuditLogEntry)
class AuditLogEntryAdmin(admin.ModelAdmin):
    """Immutable administrative audit trail viewer adhering to FR-017 & Constitution Principle VII."""

    list_display = (
        "action_time",
        "user_email",
        "ip_address",
        "action_flag",
        "content_type",
        "object_repr",
    )
    list_filter = ("action_flag", "content_type", "action_time")
    search_fields = ("user_email", "object_repr", "ip_address")
    ordering = ("-action_time",)

    # All fields strictly read-only
    readonly_fields = (
        "id",
        "action_time",
        "user",
        "user_email",
        "ip_address",
        "action_flag",
        "content_type",
        "object_id",
        "object_repr",
        "change_message",
    )

    def has_add_permission(self, request):
        """Audit log is immutable: manual creation forbidden."""
        return False

    def has_change_permission(self, request, obj=None):
        """Audit log is immutable: edits forbidden."""
        return False

    def has_delete_permission(self, request, obj=None):
        """Audit log is immutable: deletions forbidden."""
        return False


# Register with hardened StaffOTPAdminSite
staff_admin_site.register(User, UserDossierAdmin)
staff_admin_site.register(AuditLogEntry, AuditLogEntryAdmin)
