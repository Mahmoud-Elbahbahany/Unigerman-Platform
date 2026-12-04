import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronRight, Sparkles } from 'lucide-react';
import { useFragmentScroll } from '../features/services/useFragmentScroll';
import { useLanguage } from '../hooks/useLanguage';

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
  const { lang, isRtl } = useLanguage();
  const sectors = t('services.sectors', { returnObjects: true }) as ServiceView[];
  useFragmentScroll(hash);

  return (
    <div className="bg-brand-page">
      <section className="relative overflow-hidden bg-brand-deep pb-14 pt-28 text-white sm:pb-16 sm:pt-32">
        <div className="pointer-events-none absolute end-0 top-0 h-96 w-96 rounded-full bg-brand-accent/20 blur-[120px]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-brand-purple-soft/75">
            <Link to={`/${lang}`} className="hover:text-white">{t('nav.home')}</Link>
            <ChevronRight className="h-3.5 w-3.5 rtl-flip" aria-hidden="true" />
            <span className="text-white">{t('nav.services')}</span>
          </nav>

          <div className="max-w-3xl space-y-4 text-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-accent/30 bg-brand-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent-soft">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRtl ? 'قطاعات خدمات يوني جيرمان' : 'UniGerman Service Sectors'}
            </span>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
              {t('services.title')}
            </h1>
          </div>

          <nav aria-label="Service sectors" className="mt-8 flex flex-wrap gap-2">
            {sectors.map((sector) => (
              <a
                key={sector.id}
                href={sector.fragment}
                className="inline-flex min-h-[44px] items-center rounded-full border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:bg-white hover:text-brand-primary sm:text-sm"
              >
                {sector.heading}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
        {sectors.map((sector, idx) => (
          <section
            key={sector.id}
            id={sector.id}
            className="scroll-mt-24 overflow-hidden rounded-3xl border border-brand-border bg-white shadow-card"
          >
            <div className="grid grid-cols-1 items-center lg:grid-cols-12">
              <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                <img
                  className="h-64 w-full object-cover lg:h-full lg:min-h-[300px]"
                  src={SECTOR_IMAGES[sector.id] ?? '/images/hero-campus.jpg'}
                  alt={sector.heading}
                  loading="lazy"
                />
              </div>
              <div className="space-y-4 p-7 text-start sm:p-10 lg:col-span-7">
                <span className="inline-block rounded-full bg-brand-purple-soft px-3 py-1 text-xs font-bold text-brand-primary">
                  0{idx + 1}
                </span>
                <h2 className="text-2xl font-black text-brand-primary sm:text-3xl">
                  {sector.heading}
                </h2>
                <p className="text-sm leading-relaxed text-brand-muted sm:text-base">
                  {sector.summary}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  {sector.id === 'study' ? (
                    <>
                      <Link
                        to={`/${lang}/courses`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-button bg-brand-gradient px-5 text-sm font-bold text-white shadow-sm"
                      >
                        <span>{t('hero.explore')}</span>
                        <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
                      </Link>
                      <Link
                        to={`/${lang}/contact?sector=${encodeURIComponent(sector.id)}`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-button border border-brand-border bg-white px-5 text-sm font-bold text-brand-primary hover:border-brand-primary"
                      >
                        <span>{t('nav.contact')}</span>
                      </Link>
                    </>
                  ) : (
                    <Link
                      to={`/${lang}/contact?sector=${encodeURIComponent(sector.id)}`}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-button bg-brand-gradient px-5 text-sm font-bold text-white shadow-sm"
                    >
                      <span>{isRtl ? 'استفسر عن هذا القطاع' : 'Inquire About This Sector'}</span>
                      <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
