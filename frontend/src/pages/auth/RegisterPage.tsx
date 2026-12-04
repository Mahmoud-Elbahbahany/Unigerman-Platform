import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { registerSchema } from '../../types/auth';

export const RegisterPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { lang = 'en' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextErrors: {
      fullName?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 150) {
      nextErrors.fullName = t('validation.full_name_invalid');
    }

    const parsed = registerSchema.safeParse({ email, password });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email' && !nextErrors.email) {
          nextErrors.email = t(issue.message);
        }
        if (issue.path[0] === 'password' && !nextErrors.password) {
          nextErrors.password = t(issue.message);
        }
      }
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = t('validation.confirm_password_required');
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = t('validation.passwords_do_not_match');
    }

    if (Object.keys(nextErrors).length > 0 || !parsed.success) {
      setFieldErrors(nextErrors);
      return;
    }

    setPending(true);
    try {
      await register({ ...parsed.data, full_name: trimmedName } as typeof parsed.data);
      const returnTo = params.get('returnTo');
      const safeReturnTo =
        returnTo &&
        returnTo.startsWith('/') &&
        !returnTo.startsWith('//') &&
        !returnTo.includes('\\')
          ? returnTo
          : `/${lang}/profile`;
      navigate(safeReturnTo);
    } catch {
      setError(t('validation.register_failed'));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center bg-brand-page px-4 py-28">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-brand-border bg-white shadow-elevated">
        <div className="bg-brand-deep p-7 text-center text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-brand-accent-soft">
            <UserPlus className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-black text-white">{t('auth.registerTitle')}</h1>
          <p className="mt-1 text-xs text-brand-purple-soft/80">{t('auth.registerSubtitle')}</p>
        </div>

        <div className="p-7 text-start">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="register-full-name" className="block text-sm font-bold text-brand-primary">
                {isRtl ? 'الاسم الكامل' : 'Full Name'}
              </label>
              <input
                id="register-full-name"
                name="full_name"
                className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                type="text"
                autoComplete="name"
                value={fullName}
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? 'register-full-name-error' : undefined}
                onChange={(e) => setFullName(e.target.value)}
              />
              {fieldErrors.fullName && (
                <p id="register-full-name-error" role="alert" className="mt-1 text-xs font-semibold text-brand-error">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="register-email" className="block text-sm font-bold text-brand-primary">
                {t('auth.email')}
              </label>
              <input
                id="register-email"
                name="email"
                className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                type="email"
                autoComplete="email"
                value={email}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                onChange={(e) => setEmail(e.target.value)}
              />
              {fieldErrors.email && (
                <p id="register-email-error" role="alert" className="mt-1 text-xs font-semibold text-brand-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="register-password" className="block text-sm font-bold text-brand-primary">
                {t('auth.password')}
              </label>
              <input
                id="register-password"
                name="password"
                className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                type="password"
                autoComplete="new-password"
                value={password}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? 'register-password-hint register-password-error' : 'register-password-hint'
                }
                onChange={(e) => setPassword(e.target.value)}
              />
              <p id="register-password-hint" className="mt-1 text-xs text-brand-muted">
                {isRtl
                  ? 'يجب أن تتكون كلمة المرور من 12 حرفاً على الأقل.'
                  : 'Must be at least 12 characters long.'}
              </p>
              {fieldErrors.password && (
                <p id="register-password-error" role="alert" className="mt-1 text-xs font-semibold text-brand-error">
                  {fieldErrors.password}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="register-confirm-password" className="block text-sm font-bold text-brand-primary">
                {isRtl ? 'تأكيد كلمة المرور' : 'Confirm Password'}
              </label>
              <input
                id="register-confirm-password"
                name="confirmPassword"
                className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={fieldErrors.confirmPassword ? 'register-confirm-password-error' : undefined}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              {fieldErrors.confirmPassword && (
                <p
                  id="register-confirm-password-error"
                  role="alert"
                  className="mt-1 text-xs font-semibold text-brand-error"
                >
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-brand-error">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="min-h-[48px] w-full rounded-button bg-brand-gradient text-sm font-bold text-white shadow-card transition-opacity disabled:opacity-60"
            >
              {pending ? t('states.loading') : t('auth.register')}
            </button>
          </form>

          <div className="mt-6 border-t border-brand-border pt-4 text-center">
            <Link className="inline-flex min-h-[44px] items-center text-sm font-bold text-brand-primary hover:text-brand-accent" to={`/${lang}/login`}>
              {t('auth.login')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
