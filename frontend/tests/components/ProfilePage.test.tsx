import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { AuthProvider } from '../../src/context/AuthContext';
import { ProfilePage } from '../../src/pages/ProfilePage';
import { authApi } from '../../src/services/authApi';

vi.mock('../../src/services/authApi', () => ({
  authApi: {
    getCsrfCookie: vi.fn().mockResolvedValue({ csrfToken: 'fake-csrf' }),
    getCurrentUser: vi.fn().mockResolvedValue({
      id: 'usr-123',
      email: 'student@example.com',
      phone: '+20111222333',
      isEmailVerified: true,
      dateJoined: '2026-11-27T00:00:00Z',
    }),
    updateProfile: vi.fn().mockResolvedValue({
      id: 'usr-123',
      email: 'student@example.com',
      phone: '+49170111222',
      isEmailVerified: true,
      dateJoined: '2026-11-27T00:00:00Z',
    }),
    changePassword: vi.fn().mockResolvedValue({ message: 'Password changed successfully.' }),
    requestEmailChange: vi.fn().mockResolvedValue({ message: 'Confirmation link sent.' }),
    deleteAccount: vi.fn().mockResolvedValue({ message: 'Account deleted.' }),
    logout: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../src/services/documentApi', () => ({
  documentApi: {
    listDocuments: vi.fn().mockResolvedValue([]),
    uploadDocument: vi.fn(),
    deleteDocument: vi.fn(),
    getDocumentDownloadUrl: vi.fn(),
    getDocumentPreviewUrl: vi.fn(),
  },
}));

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders student profile information and verified badge', async () => {
    renderWithProviders(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('student@example.com').length).toBeGreaterThan(0);
      expect(screen.getByText('Verified')).toBeInTheDocument();
      expect(screen.getByDisplayValue('+20111222333')).toBeInTheDocument();
    });
  });

  it('submits updated phone number', async () => {
    renderWithProviders(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('+20111222333')).toBeInTheDocument();
    });

    const phoneInput = screen.getByDisplayValue('+20111222333');
    fireEvent.change(phoneInput, { target: { value: '+49170111222' } });

    const saveBtn = screen.getByRole('button', { name: /Save Changes|حفظ التغييرات/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(authApi.updateProfile).toHaveBeenCalledWith({ phone: '+49170111222' });
    });
  });

  it('switches to security tab and submits change password', async () => {
    renderWithProviders(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Security Settings|إعدادات الأمان/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Security Settings|إعدادات الأمان/i));

    const passInputs = screen.getAllByPlaceholderText('••••••••••••');

    fireEvent.change(passInputs[0], { target: { value: 'CurrentSecret123!' } });
    fireEvent.change(passInputs[1], { target: { value: 'NewSecretPass123!' } });
    fireEvent.change(passInputs[2], { target: { value: 'NewSecretPass123!' } });

    const submitBtn = screen.getByRole('button', { name: /Change Password|تغيير كلمة المرور/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(authApi.changePassword).toHaveBeenCalledWith({
        currentPassword: 'CurrentSecret123!',
        newPassword: 'NewSecretPass123!',
        confirmNewPassword: 'NewSecretPass123!',
      });
    });
  });

  it('opens account deletion modal and calls deleteAccount', async () => {
    renderWithProviders(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Security Settings|إعدادات الأمان/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Security Settings|إعدادات الأمان/i));

    const openDeleteBtn = screen.getByRole('button', { name: /Delete Account|حذف الحساب/i });
    fireEvent.click(openDeleteBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const passInput = within(dialog).getByPlaceholderText('••••••••••••');
    fireEvent.change(passInput, { target: { value: 'ConfirmMyDeletionPass123!' } });

    const confirmBtn = within(dialog).getByRole('button', { name: /Confirm Permanent Deletion|تأكيد الحذف النهائي/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(authApi.deleteAccount).toHaveBeenCalledWith({ password: 'ConfirmMyDeletionPass123!' });
    });
  });
});
