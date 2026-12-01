import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, MessageSquareText, Sparkles } from 'lucide-react';

export const CTASection: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  const isRtl = lang === 'ar';

  return (
    <section className="relative border-t border-brand-border/60 bg-brand-page py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[36px] border border-white/10 bg-brand-deep p-8 text-white shadow-elevated sm:p-14 md:p-20">
          <div className="pointer-events-none absolute inset-0 opacity-15 mix-blend-overlay">
            <img
              src="/images/hero-campus.jpg"
              alt=""
              className="h-full w-full object-cover"
            />
          </div>

          <div className="pointer-events-none absolute end-0 top-0 h-[500px] w-[500px] -translate-y-1/2 translate-x-1/4 rounded-full bg-brand-accent/25 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 start-0 h-[500px] w-[500px] -translate-x-1/4 translate-y-1/3 rounded-full bg-brand-accent-warm/20 blur-3xl" />

          <div className="relative z-10 mx-auto max-w-2xl space-y-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-accent-soft">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRtl ? 'ابدأ مسارك الألماني اليوم' : 'Begin Your German Pathway'}
            </span>

            <h2 className="text-3xl font-black leading-[1.12] tracking-tight text-white sm:text-4xl md:text-5xl">
              {isRtl
                ? 'هل أنت مستعد لإتقان الألمانية والدراسة في ألمانيا؟'
                : 'Ready to Master German & Study Abroad?'}
            </h2>

            <p className="mx-auto max-w-xl text-sm leading-relaxed text-brand-purple-soft/85 sm:text-base md:text-lg">
              {isRtl
                ? 'استكشف باقات اللغة والقبول الجامعي أو احجز جلسة استشارية مباشرة مع مستشارينا في القاهرة.'
                : 'Explore our fixed-price EGP courses and advisory packages or speak directly with our Cairo counselors.'}
            </p>

            <div className="flex flex-col items-center justify-center gap-4 pt-4 sm:flex-row">
              <Link
                to={`/${lang}/courses`}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-button bg-brand-gradient px-6 text-base font-bold text-white shadow-card sm:w-auto"
              >
                <span>{t('hero.explore')}</span>
                <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
              </Link>

              <Link
                to={`/${lang}/contact`}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-button border border-white/20 bg-white/10 px-6 text-base font-bold text-white transition-colors hover:bg-white hover:text-brand-primary sm:w-auto"
              >
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                <span>{t('home.cta')}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
