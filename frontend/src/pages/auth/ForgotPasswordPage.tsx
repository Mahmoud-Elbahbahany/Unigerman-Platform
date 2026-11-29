import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold text-brand-primary">{t('auth.forgotPasswordTitle')}</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block">{t('auth.email')}
          <input className="mt-1 w-full min-h-[44px] rounded-input border px-3" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {message && <p role="status">{message}</p>}
        <button type="submit" disabled={pending} className="min-h-[44px] w-full rounded-button bg-brand-primary text-white">{pending ? t('states.loading') : t('auth.sendResetLink')}</button>
      </form>
      <Link className="mt-4 inline-flex min-h-[44px] items-center" to={`/${lang}/login`}>{t('auth.login')}</Link>
    </main>
  );
};
