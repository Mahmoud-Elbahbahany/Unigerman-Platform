import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../hooks/useLanguage';

export const Footer: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useLanguage();

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-sm text-gray-500 space-y-2">
        <p>{t('footer.copyright')}</p>
        <p className="text-xs text-gray-400">{t('footer.monetaryNotice')}</p>
        <p className="flex flex-wrap justify-center gap-3">
          <Link className="underline min-h-[44px] inline-flex items-center" to={`/${lang}/contact`}>{t('nav.contact')}</Link>
          <Link className="underline min-h-[44px] inline-flex items-center" to={`/${lang}/refund-policy`}>{t('legal.refundTitle')}</Link>
          <Link className="underline min-h-[44px] inline-flex items-center" to={`/${lang}/privacy-policy`}>{t('legal.privacyTitle')}</Link>
          <Link className="underline min-h-[44px] inline-flex items-center" to={`/${lang}/terms`}>{t('legal.termsTitle')}</Link>
        </p>
      </div>
    </footer>
  );
};
