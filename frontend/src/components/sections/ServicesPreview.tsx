import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const ServicesPreview: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  return (
    <section className="px-4 py-8">
      <h2 className="text-2xl font-semibold">{t('home.services')}</h2>
      <Link to={`/${lang}/services#study`} className="inline-flex min-h-[44px] items-center">{t('home.study')}</Link>
    </section>
  );
};
