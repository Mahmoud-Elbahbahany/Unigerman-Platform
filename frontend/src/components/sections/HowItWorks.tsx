import React from 'react';
import { useTranslation } from 'react-i18next';

export const HowItWorks: React.FC = () => {
  const { t } = useTranslation();
  return (
    <section className="px-4 py-8">
      <h2 className="text-2xl">{t('home.how')}</h2>
      <ol className="list-decimal ps-5">
        {['home.h1', 'home.h2', 'home.h3', 'home.h4'].map((key) => <li key={key}>{t(key)}</li>)}
      </ol>
    </section>
  );
};
