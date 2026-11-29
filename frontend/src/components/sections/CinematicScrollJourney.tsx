import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from '../common/Globe';

export const CinematicScrollJourney: React.FC = () => {
  const { t } = useTranslation();
  return (
    <section className="px-4 py-10">
      <h2 className="text-2xl font-semibold text-brand-primary">{t('home.journey')}</h2>
      <Globe />
      <ol className="mt-4 list-decimal space-y-2 ps-5">
        {['home.j1', 'home.j2', 'home.j3', 'home.j4'].map((key) => <li key={key}>{t(key)}</li>)}
      </ol>
    </section>
  );
};
