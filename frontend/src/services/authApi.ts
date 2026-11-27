/**
 * Authentication and User Profile API service.
 *
 * Citing contracts/auth-api.json & Constitution Principle III (Session Auth, zero localStorage tokens).
 */

import { apiClient } from '../api/client';
import {
  ChangeEmailFormValues,
  ChangePasswordFormValues,
  DeleteAccountFormValues,
  ForgotPasswordFormValues,
  LoginFormValues,
  RegisterFormValues,
  ResetPasswordFormValues,
  UpdatePhoneFormValues,
  User,
} from '../types/auth';

export interface ApiUserResponse {
  id: string;
  email: string;
  phone?: string;
  is_email_verified: boolean;
  is_staff?: boolean;
  date_joined: string;
}

export function mapUserResponse(data: ApiUserResponse): User {
  return {
    id: data.id,
    email: data.email,
    phone: data.phone || '',
    isEmailVerified: data.is_email_verified,
    isStaff: data.is_staff ?? false,
    dateJoined: data.date_joined,
  };
}

export const authApi = {
  /** Fetch CSRF token and set csrftoken cookie */
  async getCsrfCookie(): Promise<{ csrfToken: string }> {
    return apiClient<{ csrfToken: string }>('/auth/csrf/');
  },

  /** Register a new student account */
  async register(data: RegisterFormValues): Promise<User> {
    const res = await apiClient<ApiUserResponse>('/auth/register/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return mapUserResponse(res);
  },

  /** Authenticate student via Argon2 session cookies */
  async login(data: LoginFormValues): Promise<User> {
    const res = await apiClient<ApiUserResponse>('/auth/login/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return mapUserResponse(res);
  },

  /** Invalidate current server session and purge cookies */
  async logout(): Promise<void> {
    await apiClient<void>('/auth/logout/', {
      method: 'POST',
    });
  },

  /** Fetch current authenticated session user */
  async getCurrentUser(): Promise<User> {
    const res = await apiClient<ApiUserResponse>('/auth/me/');
    return mapUserResponse(res);
  },

  /** Verify email address via 24-hour token */
  async verifyEmail(token: string): Promise<{ message: string; is_email_verified: boolean }> {
    return apiClient<{ message: string; is_email_verified: boolean }>('/auth/verify-email/', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  /** Resend verification email to current student */
  async resendVerification(): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/resend-verification/', {
      method: 'POST',
    });
  },

  /** Request password reset email */
  async forgotPassword(data: ForgotPasswordFormValues): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/forgot-password/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /** Submit new password using reset token */
  async resetPassword(token: string, data: ResetPasswordFormValues): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/reset-password/', {
      method: 'POST',
      body: JSON.stringify({
        token,
        new_password: data.password,
      }),
    });
  },

  /** Update student profile fields (e.g., phone) */
  async updateProfile(data: UpdatePhoneFormValues): Promise<User> {
    const res = await apiClient<ApiUserResponse>('/profile/', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    return mapUserResponse(res);
  },

  /** Change password requiring current password verification */
  async changePassword(data: ChangePasswordFormValues): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/profile/change-password/', {
      method: 'POST',
      body: JSON.stringify({
        current_password: data.currentPassword,
        new_password: data.newPassword,
      }),
    });
  },

  /** Request email address change */
  async requestEmailChange(data: ChangeEmailFormValues): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/profile/change-email/', {
      method: 'POST',
      body: JSON.stringify({
        current_password: data.currentPassword,
        new_email: data.newEmail,
      }),
    });
  },

  /** Confirm email change using token */
  async confirmEmailChange(token: string): Promise<User> {
    const res = await apiClient<ApiUserResponse>('/profile/confirm-email/', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    return mapUserResponse(res);
  },

  /** Permanently delete account and erase document vault */
  async deleteAccount(data: DeleteAccountFormValues): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/profile/delete/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
