import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Lock, Mail, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { loginSchema } from '../../types/auth';

export const LoginModal: React.FC = () => {
  const { t } = useTranslation();
  const { isLoginOpen, closeLogin, login, switchToRegister, switchToForgotPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formErrors, setFormErrors] = useState<{ email?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoginOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setFormErrors({});

    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      const fieldErrors: { email?: string; password?: string } = {};
      for (const issue of result.error.issues) {
        if (issue.path[0] === 'email') fieldErrors.email = t(issue.message);
        if (issue.path[0] === 'password') fieldErrors.password = t(issue.message);
      }
      setFormErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await login(result.data);
      closeLogin();
    } catch (err: any) {
      if (err.status === 429) {
        setApiError(t('auth.tooManyAttempts'));
      } else if (err.status === 401) {
        setApiError(t('auth.invalidCredentials'));
      } else {
        setApiError(err.message || t('common.error'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-gray-100">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-center justify-between border-b border-gray-100">
          <div>
            <h2 id="login-modal-title" className="text-xl font-bold text-gray-900">
              {t('auth.loginTitle')}
            </h2>
            <p className="text-xs text-gray-500 mt-1">{t('auth.loginSubtitle')}</p>
          </div>
          <button
            onClick={closeLogin}
            className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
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
              {t('auth.email')}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                required
                className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white transition-all text-gray-900 min-h-[44px]"
              />
            </div>
            {formErrors.email && (
              <p className="text-xs text-red-600 mt-1">{formErrors.email}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                {t('auth.password')}
              </label>
              <button
                type="button"
                onClick={switchToForgotPassword}
                className="text-xs text-primary-600 hover:text-primary-700 font-medium"
              >
                {t('auth.forgotPassword')}
              </button>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white transition-all text-gray-900 min-h-[44px]"
              />
            </div>
            {formErrors.password && (
              <p className="text-xs text-red-600 mt-1">{formErrors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-h-[44px] mt-2"
          >
            {isSubmitting ? t('common.loading') : t('auth.login')}
          </button>

          <div className="text-center pt-2">
            <span className="text-xs text-gray-500">{t('auth.noAccount')} </span>
            <button
              type="button"
              onClick={switchToRegister}
              className="text-xs text-primary-600 hover:text-primary-700 font-bold underline"
            >
              {t('auth.register')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
