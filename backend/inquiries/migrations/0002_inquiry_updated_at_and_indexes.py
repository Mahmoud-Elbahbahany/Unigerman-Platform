from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("inquiries", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="inquiry",
            name="updated_at",
            field=models.DateTimeField(auto_now=True),
        ),
        migrations.AddIndex(
            model_name="inquiry",
            index=models.Index(fields=["status", "-created_at"], name="inquiries_status_created_idx"),
        ),
        migrations.AddIndex(
            model_name="inquiry",
            index=models.Index(
                fields=["branch_id", "status", "-created_at"],
                name="inquiries_branch_status_idx",
            ),
        ),
    ]
