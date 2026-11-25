"""Admin configuration for common models."""

from django.contrib import admin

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
    )
    list_filter = ("document_type", "mime_type", "uploaded_at")
    search_fields = ("filename", "student_id")
    readonly_fields = ("id", "uploaded_at", "file_size_bytes", "mime_type")
    # Defers loading the raw binary bytea data in admin forms to avoid memory bloat
    exclude = ("file_data",)
