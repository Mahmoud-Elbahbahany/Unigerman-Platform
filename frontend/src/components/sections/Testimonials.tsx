import React from 'react';
import { useTranslation } from 'react-i18next';

export const Testimonials: React.FC = () => {
  const { t } = useTranslation();
  return (
    <section className="px-4 py-8">
      <h2>{t('home.stories')}</h2>
      <p>{t('home.storiesBody')}</p>
    </section>
  );
};
