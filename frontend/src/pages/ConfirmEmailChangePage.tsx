import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authApi } from '../services/authApi';

export const ConfirmEmailChangePage: React.FC = () => {
  const { lang = 'en' } = useParams<{ lang: string }>();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();
  const submittedTokenRef = useRef<string | null>(null);
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setState('error');
      return;
    }
    if (submittedTokenRef.current === token) {
      return;
    }
    submittedTokenRef.current = token;
    let ignore = false;

    authApi
      .confirmEmailChange(token)
      .then(() => {
        if (!ignore) setState('success');
      })
      .catch(() => {
        if (!ignore) setState('error');
      });

    return () => {
      ignore = true;
    };
  }, [searchParams]);

  return (
    <section className="mx-auto max-w-xl px-4 py-16">
      <div className="rounded-3xl border border-brand-border bg-white p-8 shadow-sm">
        {state === 'loading' && (
          <p role="status" className="text-gray-600">
            {t('common.loading')}
          </p>
        )}
        {state === 'success' && (
          <p role="status" className="text-emerald-700 font-medium">
            {t('profile.emailUpdated', 'Your email address has been updated.')}
          </p>
        )}
        {state === 'error' && (
          <p role="alert" className="text-red-700 font-medium">
            {t('common.error')}
          </p>
        )}
        <div className="mt-6">
          <Link
            to={`/${lang}/profile`}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-brand-primary px-6 py-2.5 text-sm font-semibold text-white"
          >
            {t('nav.profile', 'Profile')}
          </Link>
        </div>
      </div>
    </section>
  );
};
