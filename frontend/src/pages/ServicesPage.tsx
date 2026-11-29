import React from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useFragmentScroll } from '../features/services/useFragmentScroll';

const SECTOR_IMAGES: Record<string, string> = {
  study: '/images/language-learning.jpg',
  business: '/images/campus-collaboration.jpg',
  agriculture: '/images/cairo-advisory.jpg',
  cars: '/images/student-advising.jpg',
  events: '/images/graduation-success.jpg',
};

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
          <img
            className="mt-3 w-full aspect-video rounded-card object-cover"
            src={SECTOR_IMAGES[sector.id] ?? '/images/hero-campus.jpg'}
            alt={sector.heading}
            loading="lazy"
          />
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
