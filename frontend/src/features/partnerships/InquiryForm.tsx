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
      <div>
        <label htmlFor="partnership-institution" className="block text-sm font-medium">
          {t('partnerships.inquiry.institution')}
        </label>
        <input
          id="partnership-institution"
          name="institution"
          className="mt-1 w-full min-h-[44px] rounded border px-3"
          value={institution}
          aria-invalid={message === 'retry' && !institution.trim()}
          aria-describedby={message === 'retry' ? 'partnership-form-error' : undefined}
          onChange={(e) => setInstitution(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="partnership-role" className="block text-sm font-medium">
          {t('partnerships.inquiry.role')}
        </label>
        <input
          id="partnership-role"
          name="role"
          className="mt-1 w-full min-h-[44px] rounded border px-3"
          value={role}
          aria-invalid={message === 'retry' && !role.trim()}
          aria-describedby={message === 'retry' ? 'partnership-form-error' : undefined}
          onChange={(e) => setRole(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="partnership-intent" className="block text-sm font-medium">
          {t('partnerships.inquiry.intent')}
        </label>
        <textarea
          id="partnership-intent"
          name="intent"
          className="mt-1 w-full min-h-[88px] rounded border px-3 py-2"
          value={intent}
          aria-invalid={message === 'retry' && !intent.trim()}
          aria-describedby={message === 'retry' ? 'partnership-form-error' : undefined}
          onChange={(e) => setIntent(e.target.value)}
          required
        />
      </div>
      <button type="submit" disabled={pending} className="min-h-[44px] px-4 rounded bg-primary-600 text-white disabled:opacity-60">
        {pending ? t('partnerships.inquiry.pending') : t('partnerships.inquiry.submit')}
      </button>
      {message === 'received' && <p role="status">{t('partnerships.inquiry.received')}</p>}
      {message === 'retry' && (
        <p id="partnership-form-error" role="alert">
          {t('partnerships.inquiry.retry')}
        </p>
      )}
    </form>
  );
};
