/**
 * Authentication and Document Vault TypeScript domain types and Zod schemas.
 *
 * Citing:
 * - specs/005-auth-document-vault/data-model.md §2.1 (User)
 * - specs/005-auth-document-vault/data-model.md §2.2 (AuthToken)
 * - specs/005-auth-document-vault/data-model.md §2.3 (DocumentVaultRecord)
 * - specs/005-auth-document-vault/contracts/auth-api.json
 * - Constitution Principles I, III, VI, VII
 */

import { z } from 'zod';

// ============================================================================
// Domain Entities & DTOs
// ============================================================================

export interface User {
  id: string; // UUIDv4 citing data-model.md User.id
  email: string; // Unique normalized email citing data-model.md User.email
  phone?: string; // Optional phone citing data-model.md User.phone
  isEmailVerified: boolean; // Soft-gate flag citing data-model.md User.is_email_verified
  isStaff?: boolean;
  dateJoined: string; // ISO 8601 timestamp
}

export type DocumentCategory =
  | 'passport'
  | 'high_school_transcript'
  | 'language_certificate'
  | 'university_admission'
  | 'other';

export interface StudentDocument {
  id: string; // UUIDv4 citing data-model.md DocumentVaultRecord.id
  category: DocumentCategory; // citing data-model.md DocumentVaultRecord.document_type
  filename: string; // Original filename citing data-model.md DocumentVaultRecord.filename
  fileSizeBytes: number; // File size in bytes (1 to 5,242,880) citing data-model.md chk_doc_vault_size
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf'; // citing data-model.md chk_doc_vault_mime
  uploadedAt: string; // ISO 8601 timestamp
}

// ============================================================================
// Zod Validation Schemas
// ============================================================================

export const registerSchema = z.object({
  email: z
    .string()
    .min(1, 'validation.email_required')
    .email('validation.email_invalid')
    .max(254, 'validation.email_too_long'),
  password: z
    .string()
    .min(12, 'validation.password_min_12')
    .max(128, 'validation.password_too_long'),
  phone: z.string().max(30).optional(),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'validation.email_required')
    .email('validation.email_invalid'),
  password: z.string().min(1, 'validation.password_required'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, 'validation.email_required')
    .email('validation.email_invalid'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(12, 'validation.password_min_12')
      .max(128, 'validation.password_too_long'),
    confirmPassword: z.string().min(1, 'validation.confirm_password_required'),
  })
  .refine((data: { password: string; confirmPassword: string }) => data.password === data.confirmPassword, {
    message: 'validation.passwords_do_not_match',
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'validation.current_password_required'),
    newPassword: z
      .string()
      .min(12, 'validation.password_min_12')
      .max(128, 'validation.password_too_long'),
    confirmNewPassword: z.string().min(1, 'validation.confirm_password_required'),
  })
  .refine(
    (data: { currentPassword: string; newPassword: string; confirmNewPassword: string }) =>
      data.newPassword === data.confirmNewPassword,
    {
      message: 'validation.passwords_do_not_match',
      path: ['confirmNewPassword'],
    }
  );

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const changeEmailSchema = z.object({
  currentPassword: z.string().min(1, 'validation.current_password_required'),
  newEmail: z
    .string()
    .min(1, 'validation.email_required')
    .email('validation.email_invalid')
    .max(254, 'validation.email_too_long'),
});

export type ChangeEmailFormValues = z.infer<typeof changeEmailSchema>;

export const updatePhoneSchema = z.object({
  phone: z
    .string()
    .max(32, 'validation.phone_too_long')
    .regex(/^(\+?[0-9\s-]{8,20})?$/, 'validation.phone_invalid'),
});

export type UpdatePhoneFormValues = z.infer<typeof updatePhoneSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'validation.password_required'),
});

export type DeleteAccountFormValues = z.infer<typeof deleteAccountSchema>;
