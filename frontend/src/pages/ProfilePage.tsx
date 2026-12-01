import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  KeyRound,
  Mail,
  Phone,
  Save,
  Shield,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/authApi';
import { changeEmailSchema, changePasswordSchema, deleteAccountSchema, updatePhoneSchema } from '../types/auth';
import { DocumentVaultView } from '../components/profile/DocumentVaultView';
import { useLanguage } from '../hooks/useLanguage';

type ProfileTab = 'account' | 'vault' | 'security';

export const ProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const { user, isLoading, refreshUser, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<ProfileTab>('account');

  // Phone state
  const [phone, setPhone] = useState(user?.phone || '');
  const [phoneSuccess, setPhoneSuccess] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  React.useEffect(() => {
    if (user?.phone) {
      setPhone(user.phone);
    }
  }, [user?.phone]);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Change Email state
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailSuccess, setEmailSuccess] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isRequestingEmail, setIsRequestingEmail] = useState(false);

  // Delete Account state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Wait for auth hydration before redirecting on reload (CRIT-15)
  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-8" role="status">
        <p className="text-gray-600">{t('common.loading')}</p>
      </div>
    );
  }

  // Guard: if not authenticated, redirect or display placeholder
  if (!user) {
    return <Navigate to={`/${lang}/login?returnTo=${encodeURIComponent(`/${lang}/profile`)}`} replace />;
  }

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    setPhoneSuccess(false);

    const result = updatePhoneSchema.safeParse({ phone });
    if (!result.success) {
      setPhoneError(t(result.error.issues[0].message));
      return;
    }

    setIsSavingPhone(true);
    try {
      await authApi.updateProfile({ phone });
      await refreshUser();
      setPhoneSuccess(true);
    } catch (err: any) {
      setPhoneError(err.message || t('common.error'));
    } finally {
      setIsSavingPhone(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);

    const result = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmNewPassword,
    });
    if (!result.success) {
      setPasswordError(t(result.error.issues[0].message));
      return;
    }

    setIsChangingPassword(true);
    try {
      await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      setPasswordError(err.message || t('common.error'));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleEmailChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(false);

    const result = changeEmailSchema.safeParse({
      currentPassword: emailCurrentPassword,
      newEmail,
    });
    if (!result.success) {
      setEmailError(t(result.error.issues[0].message));
      return;
    }

    setIsRequestingEmail(true);
    try {
      await authApi.requestEmailChange({
        currentPassword: emailCurrentPassword,
        newEmail,
      });
      setEmailSuccess(true);
      setEmailCurrentPassword('');
      setNewEmail('');
    } catch (err: any) {
      setEmailError(err.message || t('common.error'));
    } finally {
      setIsRequestingEmail(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    const result = deleteAccountSchema.safeParse({ password: deletePassword });
    if (!result.success) {
      setDeleteError(t(result.error.issues[0].message));
      return;
    }

    setIsDeleting(true);
    try {
      await authApi.deleteAccount({ password: deletePassword });
      setIsDeleteModalOpen(false);
      await logout();
      navigate(`/${lang}`);
    } catch (err: any) {
      setDeleteError(err.message || t('common.error'));
    } finally {
      setIsDeleting(false);
    }
  };

  const milestones = [
    t('profile.milestones.application'),
    t('profile.milestones.language'),
    t('profile.milestones.blockedAccount'),
    t('profile.milestones.visa'),
    t('profile.milestones.housing'),
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <ol className="mb-8 grid gap-3 sm:grid-cols-5" aria-label={t('profile.milestones.label')}>
        {milestones.map((label) => (
          <li key={label} className="rounded-card border border-brand-border bg-white p-3 text-sm">{label}</li>
        ))}
      </ol>
      {/* Profile Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary-600 text-white flex items-center justify-center font-bold text-2xl shadow-sm shrink-0">
            {user.email.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{t('profile.title')}</h1>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-sm text-gray-600">{user.email}</span>
              {user.isEmailVerified ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Unverified
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200 mb-8 overflow-x-auto">
        <button
          onClick={() => setActiveTab('account')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'account'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          {t('profile.personalInfo')}
        </button>
        <button
          onClick={() => setActiveTab('vault')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'vault'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <FileText className="w-4 h-4" />
          {t('profile.documentsTab')}
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'security'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <Shield className="w-4 h-4" />
          {t('profile.securityTab')}
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'account' && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-100 shadow-sm max-w-2xl space-y-6">
          <h2 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-3">
            {t('profile.personalInfo')}
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                {t('profile.email')}
              </label>
              <div className="flex items-center gap-2 text-sm text-gray-800 bg-gray-50 px-4 py-3 rounded-xl border border-gray-200">
                <Mail className="w-4 h-4 text-gray-400" />
                <span>{user.email}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                Member Since
              </label>
              <div className="flex items-center gap-2 text-sm text-gray-800 bg-gray-50 px-4 py-3 rounded-xl border border-gray-200">
                <Calendar className="w-4 h-4 text-gray-400" />
                <span>{new Date(user.dateJoined).toLocaleDateString()}</span>
              </div>
            </div>

            <form onSubmit={handlePhoneSubmit} className="space-y-3 pt-2">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                {t('profile.phone')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+20 123 456 7890"
                  className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white transition-all text-gray-900 min-h-[44px]"
                />
              </div>

              {phoneError && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {phoneError}
                </p>
              )}
              {phoneSuccess && (
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Phone number updated successfully.
                </p>
              )}

              <button
                type="submit"
                disabled={isSavingPhone}
                className="py-2.5 px-5 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 min-h-[44px] inline-flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {isSavingPhone ? t('common.loading') : t('profile.saveChanges')}
              </button>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'vault' && <DocumentVaultView />}

      {activeTab === 'security' && (
        <div className="space-y-8 max-w-2xl">
          {/* Change Password Card */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary-600" />
              {t('profile.changePassword')}
            </h2>

            {passwordError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}
            {passwordSuccess && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-700 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                <span>Password changed successfully.</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  {t('auth.currentPassword')}
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  {t('auth.newPassword')}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={12}
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-h-[44px]"
                />
                <p className="text-[11px] text-gray-500 mt-1">{t('validation.password_min_12')}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  {t('auth.confirmPassword')}
                </label>
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-h-[44px]"
                />
              </div>

              <button
                type="submit"
                disabled={isChangingPassword}
                className="py-2.5 px-5 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 min-h-[44px]"
              >
                {isChangingPassword ? t('common.loading') : t('profile.changePassword')}
              </button>
            </form>
          </div>

          {/* Change Email Card */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary-600" />
              {t('profile.changeEmail')}
            </h2>

            {emailError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{emailError}</span>
              </div>
            )}
            {emailSuccess && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-700 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                <span>Confirmation email dispatched. Please check your new inbox.</span>
              </div>
            )}

            <form onSubmit={handleEmailChangeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  {t('auth.currentPassword')}
                </label>
                <input
                  type="password"
                  value={emailCurrentPassword}
                  onChange={(e) => setEmailCurrentPassword(e.target.value)}
                  required
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  New Email Address
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                  placeholder="newemail@example.com"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-h-[44px]"
                />
              </div>

              <button
                type="submit"
                disabled={isRequestingEmail}
                className="py-2.5 px-5 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 min-h-[44px]"
              >
                {isRequestingEmail ? t('common.loading') : t('profile.changeEmail')}
              </button>
            </form>
          </div>

          {/* Delete Account Card */}
          <div className="bg-red-50/50 rounded-2xl p-6 sm:p-8 border border-red-200 space-y-4">
            <h2 className="text-lg font-bold text-red-900 flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-red-600" />
              {t('profile.deleteAccount')}
            </h2>
            <p className="text-xs text-red-800 leading-relaxed">
              {t('profile.deleteAccountWarning')}
            </p>
            <button
              onClick={() => setIsDeleteModalOpen(true)}
              className="py-2.5 px-5 bg-red-600 hover:bg-red-700 text-white font-medium rounded-xl text-sm transition-colors shadow-sm min-h-[44px]"
            >
              {t('profile.deleteAccount')}
            </button>
          </div>
        </div>
      )}

      {/* Account Deletion Confirmation Modal */}
      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-red-100">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-lg font-bold text-gray-900">{t('profile.confirmDelete')}</h3>
              <p className="text-xs text-gray-500 mt-1">
                Please enter your password to confirm permanent account deletion.
              </p>
            </div>

            {deleteError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  {t('auth.password')}
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  required
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 min-h-[44px]"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl text-sm min-h-[44px]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isDeleting}
                  className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 min-h-[44px]"
                >
                  {isDeleting ? t('common.loading') : t('profile.confirmDelete')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
