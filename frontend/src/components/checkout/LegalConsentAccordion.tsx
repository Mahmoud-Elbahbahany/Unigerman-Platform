import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ShieldCheck } from 'lucide-react';

export const LegalConsentAccordion: React.FC = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50/50">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between p-4 text-start min-h-[44px] hover:bg-gray-100/50 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-primary-600 shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-gray-900">
            {t('checkout.legalConsentTitle')}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-gray-500 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="p-4 pt-1 text-xs sm:text-sm text-gray-600 border-t border-gray-100 bg-white space-y-2">
          <p>{t('checkout.legalConsentSummary')}</p>
        </div>
      )}
    </div>
  );
};
