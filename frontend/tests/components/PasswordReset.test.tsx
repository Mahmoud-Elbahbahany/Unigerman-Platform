import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';
import { ForgotPasswordModal } from '../../src/components/auth/ForgotPasswordModal';
import { ResetPasswordPage } from '../../src/pages/ResetPasswordPage';
import { authApi } from '../../src/services/authApi';

vi.mock('../../src/services/authApi', () => ({
  authApi: {
    getCsrfCookie: vi.fn().mockResolvedValue({ csrfToken: 'fake-csrf' }),
    getCurrentUser: vi.fn().mockRejectedValue({ status: 401 }),
    forgotPassword: vi.fn().mockResolvedValue({ message: 'Reset email sent.' }),
    resetPassword: vi.fn().mockResolvedValue({ message: 'Password reset successfully.' }),
  },
}));

const ForgotPasswordTrigger: React.FC = () => {
  const { openForgotPassword } = useAuth();
  return <button onClick={openForgotPassword}>Open Forgot Password Dialog</button>;
};

describe('Password Recovery Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('ForgotPasswordModal', () => {
    it('submits email and displays confirmation message', async () => {
      renderWithProviders(
        <AuthProvider>
          <ForgotPasswordTrigger />
          <ForgotPasswordModal />
        </AuthProvider>
      );

      fireEvent.click(screen.getByText('Open Forgot Password Dialog'));
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      const emailInput = screen.getByPlaceholderText('student@example.com');
      const submitBtn = screen.getByRole('button', { name: /Send Reset Link|إرسال رابط إعادة التعيين/i });

      fireEvent.change(emailInput, { target: { value: 'student@example.com' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: 'student@example.com' });
      });

      expect(screen.getByText(/If an account exists/i)).toBeInTheDocument();
    });
  });

  describe('ResetPasswordPage', () => {
    it('shows validation error when password is under 12 characters', async () => {
      renderWithProviders(
        <AuthProvider>
          <ResetPasswordPage />
        </AuthProvider>,
        { initialEntries: ['/en/reset-password?token=sample-test-token'] }
      );

      const passwordInputs = screen.getAllByPlaceholderText('••••••••••••');
      const submitBtn = screen.getByRole('button', { name: /Save New Password|حفظ كلمة المرور الجديدة/i });

      fireEvent.change(passwordInputs[0], { target: { value: 'short' } });
      fireEvent.change(passwordInputs[1], { target: { value: 'short' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(authApi.resetPassword).not.toHaveBeenCalled();
      });
    });

    it('submits valid matching passwords with token', async () => {
      renderWithProviders(
        <AuthProvider>
          <ResetPasswordPage />
        </AuthProvider>,
        { initialEntries: ['/en/reset-password?token=valid-token-123'] }
      );

      const passwordInputs = screen.getAllByPlaceholderText('••••••••••••');
      const submitBtn = screen.getByRole('button', { name: /Save New Password|حفظ كلمة المرور الجديدة/i });

      fireEvent.change(passwordInputs[0], { target: { value: 'NewSecurePassword123!' } });
      fireEvent.change(passwordInputs[1], { target: { value: 'NewSecurePassword123!' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(authApi.resetPassword).toHaveBeenCalledWith('valid-token-123', {
          password: 'NewSecurePassword123!',
          confirmPassword: 'NewSecurePassword123!',
        });
      });
    });
  });
});
