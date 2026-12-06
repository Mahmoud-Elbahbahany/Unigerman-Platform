import uuid

from django.db import models


class Inquiry(models.Model):
    """Inquiry.id, branch_id, name, email, phone, service_interest, message, status, created_at."""

    class Branch(models.TextChoices):
        NEW_CAIRO = "new-cairo", "New Cairo"
        MAADI = "maadi", "Maadi"

    class Status(models.TextChoices):
        NEW = "new", "New"
        CONTACTED = "contacted", "Contacted"
        CLOSED = "closed", "Closed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    branch_id = models.CharField(max_length=16, choices=Branch.choices)
    name = models.CharField(max_length=120)
    email = models.EmailField(max_length=254)
    phone = models.CharField(max_length=11)
    service_interest = models.SlugField(max_length=64)
    message = models.TextField()
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "inquiries"
        verbose_name_plural = "Inquiries"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-created_at"], name="inquiries_status_created_idx"),
            models.Index(
                fields=["branch_id", "status", "-created_at"],
                name="inquiries_branch_status_idx",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.branch_id} {self.email}"


class InstitutionalLead(models.Model):
    """Institutional partnership lead submitted via POST /api/v1/leads/ (CRIT-07, FR-023)."""

    class Locale(models.TextChoices):
        EN = "en", "English"
        AR = "ar", "Arabic"

    class Status(models.TextChoices):
        NEW = "New", "New"
        CONTACTED = "Contacted", "Contacted"
        FEASIBILITY = "Feasibility", "Feasibility"
        MOU_SIGNED = "MoU_Signed", "MoU Signed"
        CLOSED = "Closed", "Closed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kind = models.CharField(max_length=64, default="institutional-partnership")
    institution = models.CharField(max_length=255)
    role = models.CharField(max_length=150)
    audience = models.CharField(max_length=150)
    intent = models.TextField(max_length=2000)
    locale = models.CharField(max_length=5, choices=Locale.choices, default=Locale.EN)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NEW,
        db_index=True,
    )
    advisor_notes = models.TextField(blank=True, default="")
    client_ip = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "institutional_leads"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["-created_at"], name="idx_inst_lead_created_at"),
        ]

    def __str__(self) -> str:
        return f"{self.institution} ({self.role})"
