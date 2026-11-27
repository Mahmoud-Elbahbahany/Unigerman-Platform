import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { authApi } from '../services/authApi';
import { resetPasswordSchema } from '../types/auth';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../hooks/useLanguage';

export const ResetPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { openLogin } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formErrors, setFormErrors] = useState<{ password?: string; confirmPassword?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setFormErrors({});

    if (!token) {
      setApiError('Password reset token is missing from the URL.');
      return;
    }

    const result = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!result.success) {
      const errors: { password?: string; confirmPassword?: string } = {};
      for (const issue of result.error.issues) {
        if (issue.path[0] === 'password') errors.password = t(issue.message);
        if (issue.path[0] === 'confirmPassword') errors.confirmPassword = t(issue.message);
      }
      setFormErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.resetPassword(token, result.data);
      setIsSuccess(true);
    } catch (err: any) {
      setApiError(err.message || t('common.error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginClick = () => {
    navigate(`/${lang}`);
    openLogin();
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center mx-auto mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t('auth.resetPasswordTitle')}</h1>
          <p className="text-xs text-gray-500 mt-1">{t('auth.resetPasswordDesc')}</p>
        </div>

        {isSuccess ? (
          <div className="text-center py-4 space-y-4">
            <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm text-gray-700">
              Your password has been successfully reset! You can now log in using your new password.
            </p>
            <button
              type="button"
              onClick={handleLoginClick}
              className="w-full py-3 px-4 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl text-sm transition-colors min-h-[44px]"
            >
              {t('auth.login')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {apiError && (
              <div
                className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-sm text-red-700"
                role="alert"
              >
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <span>{apiError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('auth.newPassword')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                minLength={12}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white transition-all text-gray-900 min-h-[44px]"
              />
              <p className="text-[11px] text-gray-500 mt-1">
                {t('validation.password_min_12')}
              </p>
              {formErrors.password && (
                <p className="text-xs text-red-600 mt-1">{formErrors.password}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('auth.confirmPassword')}
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                minLength={12}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white transition-all text-gray-900 min-h-[44px]"
              />
              {formErrors.confirmPassword && (
                <p className="text-xs text-red-600 mt-1">{formErrors.confirmPassword}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !token}
              className="w-full py-3 px-4 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white font-medium rounded-xl text-sm transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-h-[44px] mt-2"
            >
              {isSubmitting ? t('common.loading') : t('auth.saveNewPassword')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
