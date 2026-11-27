import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';
import { LoginModal } from '../../src/components/auth/LoginModal';
import { RegisterModal } from '../../src/components/auth/RegisterModal';
import { VerificationBanner } from '../../src/components/auth/VerificationBanner';
import { authApi } from '../../src/services/authApi';

vi.mock('../../src/services/authApi', () => ({
  authApi: {
    getCsrfCookie: vi.fn().mockResolvedValue({ csrfToken: 'fake-csrf' }),
    getCurrentUser: vi.fn().mockRejectedValue({ status: 401 }),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    resendVerification: vi.fn().mockResolvedValue({ message: 'Verification email sent.' }),
  },
}));

// Test harness button component to trigger openLogin / openRegister
const AuthTestControls: React.FC = () => {
  const { openLogin, openRegister } = useAuth();
  return (
    <div>
      <button onClick={openLogin}>Open Login Dialog</button>
      <button onClick={openRegister}>Open Register Dialog</button>
    </div>
  );
};

describe('Auth Modals and Verification Banner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('LoginModal', () => {
    it('opens and closes via AuthContext', async () => {
      renderWithProviders(
        <AuthProvider>
          <AuthTestControls />
          <LoginModal />
        </AuthProvider>
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      fireEvent.click(screen.getByText('Open Login Dialog'));
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      fireEvent.click(screen.getByLabelText('Close'));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('submits credentials and calls authApi.login', async () => {
      const mockUser = {
        id: '123',
        email: 'test@example.com',
        phone: '',
        isEmailVerified: true,
        dateJoined: '2026-11-27T00:00:00Z',
      };
      vi.mocked(authApi.login).mockResolvedValueOnce(mockUser);

      renderWithProviders(
        <AuthProvider>
          <AuthTestControls />
          <LoginModal />
        </AuthProvider>
      );

      fireEvent.click(screen.getByText('Open Login Dialog'));

      const emailInput = screen.getByPlaceholderText('student@example.com');
      const passwordInput = screen.getByPlaceholderText('••••••••••••');
      const submitBtn = screen.getByRole('button', { name: /^Log In$|^تسجيل الدخول$/i });

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'SecurePass1234!' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(authApi.login).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'SecurePass1234!',
        });
      });
    });
  });

  describe('RegisterModal', () => {
    it('validates password length under 12 characters', async () => {
      renderWithProviders(
        <AuthProvider>
          <AuthTestControls />
          <RegisterModal />
        </AuthProvider>
      );

      fireEvent.click(screen.getByText('Open Register Dialog'));

      const emailInput = screen.getByPlaceholderText('student@example.com');
      const passwordInput = screen.getByPlaceholderText('••••••••••••');
      const submitBtn = screen.getByRole('button', { name: /^Register$|^إنشاء حساب$/i });

      fireEvent.change(emailInput, { target: { value: 'newstudent@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'short' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(authApi.register).not.toHaveBeenCalled();
      });
    });
  });

  describe('VerificationBanner', () => {
    it('does not render when user is not authenticated', () => {
      renderWithProviders(
        <AuthProvider>
          <VerificationBanner />
        </AuthProvider>
      );

      expect(screen.queryByRole('region')).not.toBeInTheDocument();
    });
  });
});
