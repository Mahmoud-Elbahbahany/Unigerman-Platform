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
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-created_at"]),
            models.Index(fields=["branch_id", "status", "-created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.branch_id} {self.email}"
