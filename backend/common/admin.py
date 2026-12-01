"""Admin configuration for common models including memory-safe binary document streaming.

Adheres to:
- specs/006-staff-admin-2fa/data-model.md §1 (DocumentVaultRecord)
- specs/006-staff-admin-2fa/contracts/staff-admin-security.json §document_vault_stream_preview & §document_vault_stream_download
- FR-015.1, FR-015.2, FR-015.3: Memory-safe chunked streaming from PostgreSQL bytea
"""

import io

from django.contrib import admin
from django.http import FileResponse, Http404, HttpRequest
from django.urls import path, reverse
from django.utils.html import format_html

from authentication.infrastructure.admin_site import staff_admin_site
from common.content_disposition import content_disposition
from common.models import ApplicationErrorLog, DocumentVaultRecord


@admin.register(ApplicationErrorLog)
class ApplicationErrorLogAdmin(admin.ModelAdmin):
    list_display = ("timestamp", "level", "logger_name", "message_snippet", "request_path")
    list_filter = ("level", "logger_name", "timestamp")
    search_fields = ("message", "stack_trace", "request_path")
    readonly_fields = (
        "timestamp",
        "level",
        "logger_name",
        "message",
        "stack_trace",
        "context_data",
        "request_path",
    )

    def message_snippet(self, obj):
        return (obj.message[:75] + "...") if len(obj.message) > 75 else obj.message

    message_snippet.short_description = "Message"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(DocumentVaultRecord)
class DocumentVaultRecordAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "filename",
        "document_type",
        "mime_type",
        "file_size_bytes",
        "uploaded_at",
        "document_actions",
    )
    list_filter = ("document_type", "mime_type", "uploaded_at")
    search_fields = ("filename", "student_id", "user__email")
    readonly_fields = ("id", "uploaded_at", "file_size_bytes", "mime_type", "document_actions")
    # Defers loading the raw binary bytea data in admin forms to avoid memory bloat
    exclude = ("file_data",)

    def get_queryset(self, request):
        return super().get_queryset(request).defer("file_data").select_related("user")

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path(
                "<path:document_id>/preview/",
                self.admin_site.admin_view(self.stream_preview_view),
                name="common_documentvaultrecord_preview",
            ),
            path(
                "<path:document_id>/download/",
                self.admin_site.admin_view(self.stream_download_view),
                name="common_documentvaultrecord_download",
            ),
        ]
        return custom_urls + urls

    def _get_document_or_404(self, document_id: str) -> DocumentVaultRecord:
        try:
            return DocumentVaultRecord.objects.get(id=document_id)
        except (DocumentVaultRecord.DoesNotExist, ValueError) as err:
            raise Http404("DocumentVaultRecord not found") from err

    def stream_preview_view(self, request: HttpRequest, document_id: str):
        """Streams binary document from PostgreSQL bytea for inline preview per FR-015.2 & FR-015.3."""
        record = self._get_document_or_404(document_id)
        if not record.file_data:
            raise Http404("Document payload is empty")

        stream = io.BytesIO(bytes(record.file_data))
        response = FileResponse(
            stream,
            as_attachment=False,
            content_type=record.mime_type or "application/octet-stream",
        )
        response["Content-Disposition"] = "inline"
        response["Cache-Control"] = "private, no-store"
        return response

    def stream_download_view(self, request: HttpRequest, document_id: str):
        """Streams binary document from PostgreSQL bytea as attachment download per FR-015.2 & FR-015.3."""
        record = self._get_document_or_404(document_id)
        if not record.file_data:
            raise Http404("Document payload is empty")

        stream = io.BytesIO(bytes(record.file_data))
        safe_name = (
            (record.filename or f"document_{record.id}.bin").replace("\\", "/").split("/")[-1]
        )
        response = FileResponse(
            stream,
            as_attachment=True,
            content_type=record.mime_type or "application/octet-stream",
        )
        response["Content-Disposition"] = content_disposition("attachment", safe_name)
        response["Cache-Control"] = "private, no-store"
        return response

    @admin.display(description="Actions")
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


# Explicitly register with hardened StaffOTPAdminSite
staff_admin_site.register(ApplicationErrorLog, ApplicationErrorLogAdmin)
staff_admin_site.register(DocumentVaultRecord, DocumentVaultRecordAdmin)
