import React from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useFragmentScroll } from '../features/services/useFragmentScroll';

interface ServiceView {
  id: string;
  fragment: string;
  heading: string;
  summary: string;
}

export const ServicesPage: React.FC = () => {
  const { hash } = useLocation();
  const { t } = useTranslation();
  const sectors = t('services.sectors', { returnObjects: true }) as ServiceView[];
  useFragmentScroll(hash);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-16">
      <h1 className="text-2xl font-bold">{t('services.title')}</h1>
      {sectors.map((sector) => (
        <section key={sector.id} id={sector.id} className="scroll-mt-20">
          <h2 className="text-xl font-semibold">{sector.heading}</h2>
          <p>{sector.summary}</p>
          <div className="mt-3 w-full min-h-[240px] aspect-video sm:aspect-[16/9] bg-gray-200" role="img" aria-label={sector.heading} />
        </section>
      ))}
      <nav className="flex flex-col gap-2">
        {sectors.map((sector) => (
          <a key={sector.id} className="min-h-[44px] inline-flex items-center" href={sector.fragment}>
            {sector.heading}
          </a>
        ))}
      </nav>
    </div>
  );
};
