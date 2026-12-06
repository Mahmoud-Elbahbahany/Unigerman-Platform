from django.db import migrations


def apply_arabic(apps, schema_editor):
    Product = apps.get_model("catalog", "Product")
    from catalog.application.arabic_copy import ARABIC_DESCRIPTIONS

    for slug, text in ARABIC_DESCRIPTIONS.items():
        Product.objects.filter(slug=slug).update(description_ar=text)


def noop_reverse(apps, schema_editor):
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(apply_arabic, noop_reverse),
    ]
