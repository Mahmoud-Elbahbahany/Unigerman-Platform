import React from 'react';
import { useTranslation } from 'react-i18next';

export const FAQSection: React.FC = () => {
  const { t } = useTranslation();
  return (
    <section className="px-4 py-8">
      <h2>{t('home.faq')}</h2>
      <p>{t('home.faqBody')}</p>
    </section>
  );
};
