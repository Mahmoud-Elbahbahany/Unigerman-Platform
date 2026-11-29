import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
      navigate(returnTo && returnTo.startsWith('/') ? returnTo : `/${lang}/profile`);
    } catch {
      setError(t('auth.invalidCredentials'));
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold text-brand-primary">{t('auth.loginTitle')}</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block">{t('auth.email')}
          <input className="mt-1 w-full min-h-[44px] rounded-input border" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">{t('auth.password')}
          <input className="mt-1 w-full min-h-[44px] rounded-input border" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={pending} className="min-h-[44px] w-full rounded-button bg-brand-primary text-white">{pending ? t('states.loading') : t('auth.login')}</button>
      </form>
      <p className="mt-4"><Link to={`/${lang}/register`}>{t('auth.registerTitle')}</Link></p>
      <p><Link to={`/${lang}/forgot-password`}>{t('auth.forgotPassword')}</Link></p>
    </main>
  );
};
