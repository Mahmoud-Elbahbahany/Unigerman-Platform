# Generated migration for ApplicationErrorLog

from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="ApplicationErrorLog",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("timestamp", models.DateTimeField(db_index=True, default=django.utils.timezone.now)),
                (
                    "level",
                    models.CharField(
                        choices=[("ERROR", "ERROR"), ("CRITICAL", "CRITICAL")],
                        db_index=True,
                        default="ERROR",
                        max_length=20,
                    ),
                ),
                ("logger_name", models.CharField(db_index=True, max_length=255)),
                ("message", models.TextField()),
                ("stack_trace", models.TextField(blank=True, null=True)),
                ("context_data", models.JSONField(blank=True, default=dict)),
                ("request_path", models.CharField(blank=True, max_length=512, null=True)),
            ],
            options={
                "db_table": "common_application_error_log",
                "ordering": ["-timestamp"],
            },
        ),
        migrations.AddIndex(
            model_name="applicationerrorlog",
            index=models.Index(fields=["-timestamp"], name="idx_err_log_timestamp"),
        ),
        migrations.AddIndex(
            model_name="applicationerrorlog",
            index=models.Index(fields=["level"], name="idx_err_log_level"),
        ),
        migrations.AddIndex(
            model_name="applicationerrorlog",
            index=models.Index(fields=["logger_name"], name="idx_err_log_logger"),
        ),
    ]
