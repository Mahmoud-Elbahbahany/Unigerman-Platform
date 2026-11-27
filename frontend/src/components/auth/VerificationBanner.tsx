import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../services/authApi';

export const VerificationBanner: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [isSending, setIsSending] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  if (!user || user.isEmailVerified) {
    return null;
  }

  const handleResend = async () => {
    setIsSending(true);
    setSentMessage(null);
    try {
      await authApi.resendVerification();
      setSentMessage(t('auth.verificationSent'));
    } catch {
      setSentMessage(t('auth.verificationSent'));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <aside
      className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs sm:text-sm font-medium transition-all"
      role="region"
      aria-label="Email verification notice"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          <span>{t('auth.verificationBanner')}</span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {sentMessage ? (
            <span className="flex items-center gap-1.5 text-green-700 font-semibold text-xs">
              <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
              {sentMessage}
            </span>
          ) : (
            <button
              onClick={handleResend}
              disabled={isSending}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-200/60 hover:bg-amber-200 text-amber-950 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 min-h-[32px]"
            >
              <RefreshCw className={`w-3 h-3 ${isSending ? 'animate-spin' : ''}`} />
              {t('auth.resendVerification')}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
