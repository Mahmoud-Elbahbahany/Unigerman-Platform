import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { loginSchema } from '../../types/auth';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang = 'en' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(t('auth.invalidCredentials'));
      return;
    }
    setPending(true);
    try {
      await login(parsed.data);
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
      setError(t('auth.invalidCredentials'));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center bg-brand-page px-4 py-28">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-brand-border bg-white shadow-elevated">
        <div className="bg-brand-deep p-7 text-center text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-brand-accent-soft">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-black text-white">{t('auth.loginTitle')}</h1>
          <p className="mt-1 text-xs text-brand-purple-soft/80">{t('auth.loginSubtitle')}</p>
        </div>

        <div className="p-7 text-start">
          <form onSubmit={onSubmit} className="space-y-4">
            <label className="block text-sm font-bold text-brand-primary">
              {t('auth.email')}
              <input
                className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="block text-sm font-bold text-brand-primary">
              {t('auth.password')}
              <input
                className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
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
              {pending ? t('states.loading') : t('auth.login')}
            </button>
          </form>

          <div className="mt-6 space-y-2 border-t border-brand-border pt-4 text-center text-sm">
            <p>
              <Link className="font-bold text-brand-primary hover:text-brand-accent" to={`/${lang}/register`}>
                {t('auth.registerTitle')}
              </Link>
            </p>
            <p>
              <Link className="text-xs font-semibold text-brand-muted hover:text-brand-primary" to={`/${lang}/forgot-password`}>
                {t('auth.forgotPassword')}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
