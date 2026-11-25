# Generated migration for DocumentVaultRecord

import uuid
from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):

    dependencies = [
        ("common", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="DocumentVaultRecord",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("student_id", models.UUIDField(blank=True, db_index=True, null=True)),
                (
                    "document_type",
                    models.CharField(
                        choices=[
                            ("PASSPORT", "Passport"),
                            ("NATIONAL_ID", "National ID"),
                            ("CERTIFICATE", "Academic Certificate"),
                            ("TRANSCRIPT", "Transcript"),
                            ("OTHER", "Other Verification Document"),
                        ],
                        default="OTHER",
                        max_length=50,
                    ),
                ),
                ("filename", models.CharField(max_length=255)),
                (
                    "mime_type",
                    models.CharField(
                        choices=[
                            ("image/jpeg", "JPEG Image"),
                            ("image/png", "PNG Image"),
                            ("application/pdf", "PDF Document"),
                        ],
                        max_length=100,
                    ),
                ),
                ("file_size_bytes", models.PositiveIntegerField(help_text="File size in bytes, capped strictly at 5 MB (5,242,880 bytes).")),
                ("file_data", models.BinaryField(help_text="Binary bytea payload stored directly in PostgreSQL without external object storage.")),
                ("uploaded_at", models.DateTimeField(db_index=True, default=django.utils.timezone.now)),
            ],
            options={
                "db_table": "common_document_vault",
                "ordering": ["-uploaded_at"],
            },
        ),
        migrations.AddConstraint(
            model_name="documentvaultrecord",
            constraint=models.CheckConstraint(
                condition=models.Q(file_size_bytes__gt=0) & models.Q(file_size_bytes__lte=5242880),
                name="chk_doc_vault_size",
            ),
        ),
        migrations.AddConstraint(
            model_name="documentvaultrecord",
            constraint=models.CheckConstraint(
                condition=models.Q(mime_type__in=["image/jpeg", "image/png", "application/pdf"]),
                name="chk_doc_vault_mime",
            ),
        ),
        migrations.AddIndex(
            model_name="documentvaultrecord",
            index=models.Index(fields=["student_id"], name="idx_doc_vault_student"),
        ),
        migrations.AddIndex(
            model_name="documentvaultrecord",
            index=models.Index(fields=["-uploaded_at"], name="idx_doc_vault_uploaded"),
        ),
    ]
