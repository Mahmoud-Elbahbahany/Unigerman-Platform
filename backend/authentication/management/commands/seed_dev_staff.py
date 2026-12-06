"""Create a local Staff Advisor group, a staff user, and a superuser.

Passwords come from the environment. The command refuses to run when DEBUG is false.
"""

import os

from django.conf import settings
from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand, CommandError

from authentication.infrastructure.models import User

STAFF_GROUP = "Staff Advisor"
# Orders, refunds, inquiries, and student dossier updates. No user creation,
# no audit-log changes, and no permission to grant staff or superuser rights
# beyond what the admin form already hides from non-superusers.
_PERMISSIONS = (
    "orders.view_order",
    "orders.change_order",
    "orders.view_orderitem",
    "orders.view_orderrefundrecord",
    "orders.add_orderrefundrecord",
    "orders.change_orderrefundrecord",
    "inquiries.view_inquiry",
    "inquiries.change_inquiry",
    "inquiries.view_institutionallead",
    "inquiries.change_institutionallead",
    "authentication.view_user",
    "authentication.change_user",
)


class Command(BaseCommand):
    help = "Seed the Staff Advisor group and dev-only staff and superuser accounts."

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_dev_staff refuses to run when DJANGO_DEBUG is false.")

        staff_email = os.environ.get("DEV_STAFF_EMAIL", "dev.staff@unigerman.test")
        super_email = os.environ.get("DEV_SUPERUSER_EMAIL", "dev.superuser@unigerman.test")
        staff_password = os.environ.get("DEV_STAFF_PASSWORD", "")
        super_password = os.environ.get("DEV_SUPERUSER_PASSWORD", "")
        if not staff_password or not super_password:
            raise CommandError(
                "Set DEV_STAFF_PASSWORD and DEV_SUPERUSER_PASSWORD in the environment. "
                "Do not store them in the repository. Production accounts are created with "
                "createsuperuser, then enrolled in TOTP."
            )

        group, _created = Group.objects.get_or_create(name=STAFF_GROUP)
        permissions = []
        for label in _PERMISSIONS:
            app_label, codename = label.split(".", 1)
            permissions.append(
                Permission.objects.get(content_type__app_label=app_label, codename=codename)
            )
        group.permissions.set(permissions)

        staff, _created = User.objects.get_or_create(
            email=staff_email,
            defaults={"full_name": "Dev Staff", "is_staff": True, "is_superuser": False},
        )
        staff.is_staff = True
        staff.is_superuser = False
        staff.set_password(staff_password)
        staff.save()
        staff.groups.add(group)

        admin, _created = User.objects.get_or_create(
            email=super_email,
            defaults={"full_name": "Dev Superuser", "is_staff": True, "is_superuser": True},
        )
        admin.is_staff = True
        admin.is_superuser = True
        admin.set_password(super_password)
        admin.save()

        self.stdout.write(
            self.style.SUCCESS(
                f"Staff Advisor group ready. Staff: {staff_email}. Superuser: {super_email}."
            )
        )
