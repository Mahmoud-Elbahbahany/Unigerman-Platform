import React from 'react';
import { useTranslation } from 'react-i18next';

export const TermsPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <article className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">{t('legal.termsTitle')}</h1>
      <p className="leading-7">{t('legal.termsBody')}</p>
    </article>
  );
};
