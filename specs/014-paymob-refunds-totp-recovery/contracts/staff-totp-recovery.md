# Contract: Staff TOTP Backup Recovery Codes

**Feature**: `014-paymob-refunds-totp-recovery`

## 1. Enrollment Flow (`/totp/setup/`)
- **Trigger**: Staff Advisor or Superuser submits a valid 6-digit TOTP code to confirm their new `TOTPDevice`.
- **Output**:
  - `TOTPService.verify_and_confirm_device(user, token) -> bool` confirms the device, sets `user.is_totp_enabled = True`, generates **8** unique `XXXX-XXXX` recovery codes, persists their Argon2 hashes in `StaffTOTPRecoveryCode`, and exposes the plaintext list **once** via `totp_service.last_generated_recovery_codes`.
  - The setup view renders the 8 recovery codes once on a dedicated confirmation state with a warning to save them securely and a button to proceed to the staff admin dashboard.
  - Reloading or revisiting `/totp/setup/` after confirmation does NOT re-display plaintext codes.

## 2. Staff Admin Login Flow (`StaffOTPAdminSite.login` & `templates/admin/login.html`)
- **Authenticator path**: `otp_token` accepts only a 6-digit TOTP code. A value shaped like `XXXX-XXXX` in that field is an invalid authenticator code.
- **Backup path**: After the password step, `templates/admin/login.html` renders a “Use a backup code” toggle that reveals a separate `backup_code` input field and posts `backup_code` instead of `otp_token` to `StaffOTPAdminSite.login`. The value is trimmed, uppercased, and matched with or without the hyphen.
- **Rate Limiting**: Failed authenticator codes and failed or already-used backup codes increment `StaffTOTPRateLimiter` (5 failed attempts per account per 15 minutes).
- **On Recovery Code Success**:
  - That one row is consumed atomically via `StaffTOTPRecoveryCode.objects.filter(pk=matched.pk, is_used=False).update(is_used=True, used_at=now())` requiring `updated == 1`.
  - Staff user is logged in and sees a Django admin warning banner: `"You signed in using a backup recovery code. You have {remaining} unused recovery code(s) remaining."`

## 3. Emergency CLI Reset (`python manage.py reset_totp_device <email>`)
- Deletes all `TOTPDevice` records AND all `StaffTOTPRecoveryCode` records for the target user, sets `is_totp_enabled = False`, and resets the rate limiter.

## 4. Log Scrubbing (`backend/common/logging.py`)
- `SENSITIVE_KEYS` adds `"recovery_code"` and `"backup_code"` (`"token"` is already present and substring-matches `"totp_token"` and `"otp_token"`) so any structured log or persisted error payload carrying those keys is redacted to `"[REDACTED]"`.
