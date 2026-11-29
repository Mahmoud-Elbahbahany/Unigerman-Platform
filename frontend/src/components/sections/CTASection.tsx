import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const CTASection: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  return (
    <section className="bg-brand-primary px-4 py-10 text-white">
      <Link to={`/${lang}/contact`} className="inline-flex min-h-[44px] items-center rounded-button bg-brand-accent px-5">{t('home.cta')}</Link>
    </section>
  );
};
