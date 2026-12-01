import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { KeyRound } from 'lucide-react';
import { authApi } from '../../services/authApi';
import { forgotPasswordSchema } from '../../types/auth';

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang = 'en' } = useParams();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setMessage(t('auth.invalidCredentials'));
      return;
    }
    setPending(true);
    try {
      const result = await authApi.forgotPassword(parsed.data);
      setMessage(result.message);
    } catch {
      setMessage(t('auth.forgotPasswordDesc'));
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-brand-page px-4 py-28">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-brand-border bg-white shadow-elevated">
        <div className="bg-brand-deep p-7 text-center text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-brand-accent-soft">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-black text-white">{t('auth.forgotPasswordTitle')}</h1>
          <p className="mt-1 text-xs text-brand-purple-soft/80">{t('auth.forgotPasswordDesc')}</p>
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
            {message && (
              <p role="status" className="rounded-xl bg-brand-purple-soft/60 p-3 text-xs font-semibold text-brand-primary">
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="min-h-[48px] w-full rounded-button bg-brand-gradient text-sm font-bold text-white shadow-card transition-opacity disabled:opacity-60"
            >
              {pending ? t('states.loading') : t('auth.sendResetLink')}
            </button>
          </form>

          <div className="mt-6 border-t border-brand-border pt-4 text-center">
            <Link className="inline-flex min-h-[44px] items-center text-sm font-bold text-brand-primary hover:text-brand-accent" to={`/${lang}/login`}>
              {t('auth.login')}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
};
