import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Compass, RotateCw, Sparkles } from 'lucide-react';
import { PlacementModal } from '../common/PlacementModal';
import { Globe } from '../common/Globe';

const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const;
type Level = (typeof LEVELS)[number];

export const HeroSection: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  const [level, setLevel] = useState<Level>('B1');
  const [flipped, setFlipped] = useState(false);
  const [open, setOpen] = useState(false);
  const headline = t('hero.headline');
  const [lead, rest] = headline.split('.');

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#140924] via-[#24133F] to-[#180D2D] pb-16 pt-28 text-white sm:pb-24 sm:pt-36 lg:pb-32 lg:pt-40">
      <div className="pointer-events-none absolute start-1/4 top-0 -z-10 h-[500px] w-[500px] rounded-full bg-brand-accent/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-10 end-1/4 -z-10 h-[600px] w-[600px] rounded-full bg-brand-accent-warm/15 blur-[140px]" />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col items-start text-start lg:col-span-6">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-accent/40 bg-brand-accent/20 px-3.5 py-1.5 text-xs font-bold tracking-wide text-brand-accent-soft">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t('hero.eyebrow')}
          </p>
          <h1 className="mb-5 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            {lead}.
            <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-[#FF6B6B] via-[#F28A32] to-[#FFD166] bg-clip-text text-transparent">
              {rest ? `${rest.trim()}.` : t('hero.headline')}
            </span>
          </h1>
          <p className="mb-6 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">{t('hero.paragraph')}</p>
          <div className="mb-8 w-full rounded-2xl border border-white/15 bg-white/5 p-3 shadow-elevated backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">CEFR</span>
              <span className="text-[11px] font-bold text-brand-accent-soft">Goethe & telc</span>
            </div>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="CEFR level">
              {LEVELS.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={level === key}
                  className={`min-h-[44px] rounded-xl p-2 text-center ${
                    level === key
                      ? 'bg-gradient-to-r from-brand-accent to-brand-accent-warm font-black text-white'
                      : 'bg-white/10 font-bold text-white/90'
                  }`}
                  onClick={() => setLevel(key)}
                >
                  <span className="block text-sm leading-none sm:text-base">{key}</span>
                  <span className="mt-0.5 block text-[10px] font-medium opacity-80" aria-hidden="true">{t(`hero.hours${key}`)}</span>
                </button>
              ))}
            </div>
            <p className="mt-2.5 border-t border-white/10 pt-2 text-xs text-white/80">{t(`hero.milestone${level}`)}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to={`/${lang}/courses`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-button bg-gradient-to-r from-brand-accent to-brand-accent-warm px-5 font-bold text-white"
            >
              {t('hero.explore')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-button border border-white/25 bg-white/10 px-5"
              onClick={() => setOpen(true)}
            >
              <Compass className="h-4 w-4" aria-hidden="true" /> {t('hero.discover')}
            </button>
          </div>
          <div className="mt-8 grid w-full grid-cols-3 gap-3 border-t border-white/15 pt-4 text-sm">
            <p><strong className="block text-2xl">A1 – C1</strong>{t('hero.metricTracks')}</p>
            <p><strong className="block text-2xl text-[#FF6B6B]">100%</strong>{t('hero.metricCurriculum')}</p>
            <p><strong className="block text-2xl">Max 10</strong>{t('hero.metricCohort')}</p>
          </div>
        </div>
        <div className="relative lg:col-span-6">
          <img src="/images/language-learning.jpg" alt="" width={640} height={420} className="h-[420px] w-full rounded-[32px] object-cover" />
          <p className="absolute bottom-6 start-4 max-w-[220px] rounded-2xl bg-[#180D2D]/80 px-3 py-2 text-xs font-semibold text-white">
            {t('hero.metricCurriculum')}
          </p>
          <button
            type="button"
            className="absolute -top-4 end-0 w-56 rounded-2xl bg-white p-4 text-start text-brand-primary shadow-card"
            aria-pressed={flipped}
            onClick={() => setFlipped((value) => !value)}
          >
            <span className="flex items-center justify-between text-[10px] font-bold uppercase text-brand-accent">
              {t('hero.vocabCategory')}
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            {flipped ? (
              <span className="mt-2 block">{t('hero.vocabEn')}</span>
            ) : (
              <span className="mt-2 block text-2xl font-black">Die Zukunft</span>
            )}
          </button>
          <div className="absolute -bottom-8 end-4 hidden w-48 rounded-3xl bg-[#180D2D]/95 p-2 md:block">
            <Globe />
          </div>
        </div>
      </div>
      <PlacementModal open={open} onClose={() => setOpen(false)} />
    </section>
  );
};
