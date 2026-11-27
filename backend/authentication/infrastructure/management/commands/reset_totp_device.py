"""Emergency CLI command to reset staff TOTP device and lockout.

Adheres to:
- specs/006-staff-admin-2fa/contracts/staff-admin-security.json §cli_commands.reset_totp_device
- Exit code 0: Success. TOTP devices deleted, is_totp_enabled set to False.
- Exit code 1: User not found or user is not a staff member.
"""

from django.core.management.base import BaseCommand, CommandError

from authentication.application.totp_service import TOTPService


class Command(BaseCommand):
    help = "Emergency recovery command to clear staff TOTP devices and reset lockout state."

    def add_arguments(self, parser):
        parser.add_argument(
            "email",
            type=str,
            help="Email address of the staff user to reset",
        )

    def handle(self, *args, **options):
        email = options["email"].strip().lower()
        service = TOTPService()

        success = service.reset_totp_for_user(email)
        if not success:
            raise CommandError(f"User '{email}' not found or is not a staff member.")

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully reset TOTP 2FA for staff user '{email}'. "
                "All devices deleted, is_totp_enabled=False, and lockout counters cleared."
            )
        )
