import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { registerSchema } from '../../types/auth';

export const RegisterPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang = 'en' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = registerSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(t('auth.invalidCredentials'));
      return;
    }
    setPending(true);
    try {
      await register(parsed.data);
      const returnTo = params.get('returnTo');
      navigate(returnTo && returnTo.startsWith('/') ? returnTo : `/${lang}/profile`);
    } catch {
      setError(t('auth.invalidCredentials'));
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold text-brand-primary">{t('auth.registerTitle')}</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block">{t('auth.email')}
          <input className="mt-1 w-full min-h-[44px] rounded-input border px-3" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">{t('auth.password')}
          <input className="mt-1 w-full min-h-[44px] rounded-input border px-3" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={pending} className="min-h-[44px] w-full rounded-button bg-brand-primary text-white">{pending ? t('states.loading') : t('auth.register')}</button>
      </form>
      <Link className="mt-4 inline-flex min-h-[44px] items-center" to={`/${lang}/login`}>{t('auth.login')}</Link>
    </main>
  );
};
