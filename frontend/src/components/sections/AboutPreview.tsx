import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const AboutPreview: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  return (
    <section className="grid gap-4 px-4 py-8 sm:grid-cols-4">
      {['home.m1', 'home.m2', 'home.m3', 'home.m4'].map((key) => (
        <p key={key} className="rounded-card bg-white p-4 shadow-card">{t(key)}</p>
      ))}
      <Link to={`/${lang}/about`} className="inline-flex min-h-[44px] items-center text-brand-accent">{t('home.about')}</Link>
    </section>
  );
};
