import React from 'react';
import { useTranslation } from 'react-i18next';

export const TrustStrip: React.FC = () => {
  const { t } = useTranslation();
  const items = ['home.trust1', 'home.trust2', 'home.trust3', 'home.trust4'];
  return (
    <section id="trust-strip" aria-label={t('home.trust1')} className="relative z-10 mx-auto -mt-8 grid max-w-6xl gap-4 px-4 sm:grid-cols-4">
      {items.map((key) => (
        <article key={key} className="rounded-card bg-white p-5 text-brand-primary shadow-card">
          <h3 className="font-bold">{t(key)}</h3>
          <p className="mt-2 text-sm leading-relaxed text-brand-muted">{t(`${key}Body`)}</p>
        </article>
      ))}
    </section>
  );
};
