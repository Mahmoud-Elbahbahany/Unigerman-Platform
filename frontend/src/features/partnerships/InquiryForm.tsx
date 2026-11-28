import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createInquiry, submitInquiry } from './submitInquiry';

interface InquiryFormProps {
  audience: 'schools' | 'universities';
  locale: 'en' | 'ar';
}

export const InquiryForm: React.FC<InquiryFormProps> = ({ audience, locale }) => {
  const { t } = useTranslation();
  const [institution, setInstitution] = useState('');
  const [role, setRole] = useState('');
  const [intent, setIntent] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<'received' | 'retry' | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const payload = createInquiry({ institution, role, audience, intent, locale });
    if (!payload) {
      setMessage('retry');
      return;
    }
    setPending(true);
    const result = await submitInquiry(payload);
    setPending(false);
    setMessage(result.ok ? 'received' : 'retry');
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <label className="block text-sm font-medium">
        {t('partnerships.inquiry.institution')}
        <input className="mt-1 w-full min-h-[44px] rounded border px-3" value={institution} onChange={(e) => setInstitution(e.target.value)} required />
      </label>
      <label className="block text-sm font-medium">
        {t('partnerships.inquiry.role')}
        <input className="mt-1 w-full min-h-[44px] rounded border px-3" value={role} onChange={(e) => setRole(e.target.value)} required />
      </label>
      <label className="block text-sm font-medium">
        {t('partnerships.inquiry.intent')}
        <textarea className="mt-1 w-full min-h-[88px] rounded border px-3 py-2" value={intent} onChange={(e) => setIntent(e.target.value)} required />
      </label>
      <button type="submit" disabled={pending} className="min-h-[44px] px-4 rounded bg-primary-600 text-white disabled:opacity-60">
        {pending ? t('partnerships.inquiry.pending') : t('partnerships.inquiry.submit')}
      </button>
      {message === 'received' && <p role="status">{t('partnerships.inquiry.received')}</p>}
      {message === 'retry' && <p role="alert">{t('partnerships.inquiry.retry')}</p>}
    </form>
  );
};
