import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { authApi } from '../services/authApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../hooks/useLanguage';

export const VerifyEmailPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { refreshUser } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submittedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      setErrorMessage(t('auth.verificationTokenMissing'));
      return;
    }

    if (submittedTokenRef.current === token) {
      return;
    }
    submittedTokenRef.current = token;
    let ignore = false;

    authApi
      .verifyEmail(token)
      .then(async () => {
        if (ignore) return;
        setIsSuccess(true);
        await refreshUser();
      })
      .catch((err: unknown) => {
        if (ignore) return;
        const raw = err instanceof Error ? err.message : '';
        const msg = !raw || /at least 16 characters/i.test(raw) ? t('auth.verificationLinkInvalid') : raw;
        setErrorMessage(msg);
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
      submittedTokenRef.current = null;
    };
  }, [token, refreshUser, t]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-gray-100 p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary-100 text-primary-600 flex items-center justify-center mx-auto mb-4">
          <MailCheck className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">{t('auth.emailVerificationTitle')}</h1>

        {isLoading ? (
          <div className="py-8 space-y-3">
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin mx-auto" />
            <p className="text-sm text-gray-500">{t('common.loading')}</p>
          </div>
        ) : isSuccess ? (
          <div className="py-4 space-y-5">
            <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm text-gray-700">{t('auth.emailVerifiedSuccess')}</p>
            <Link
              to={`/${lang}`}
              className="inline-flex items-center justify-center w-full py-3 px-4 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl text-sm transition-colors min-h-[44px]"
            >
              {t('auth.continueToCatalog')}
            </Link>
          </div>
        ) : (
          <div className="py-4 space-y-5">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <p className="text-sm text-red-700">{errorMessage}</p>
            <Link
              to={`/${lang}`}
              className="inline-flex items-center justify-center w-full py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium rounded-xl text-sm transition-colors min-h-[44px]"
            >
              {t('auth.backToHome')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
