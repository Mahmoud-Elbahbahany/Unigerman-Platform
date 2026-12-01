import React from 'react';
import { useTranslation } from 'react-i18next';
import { Award, Check, Languages, Milestone, Target } from 'lucide-react';
import { Card3D } from '../common/Card3D';
import { useLanguage } from '../../hooks/useLanguage';

export const TrustStrip: React.FC = () => {
  const { t } = useTranslation();
  const { isRtl } = useLanguage();

  const items = [
    {
      icon: Target,
      title: t('home.trust1'),
      body: t('home.trust1Body'),
      metric: isRtl ? 'فردي' : 'Individual',
      metricLabel: isRtl ? 'استراتيجية قبول مخصصة' : 'Admissions Strategy',
    },
    {
      icon: Milestone,
      title: t('home.trust2'),
      body: t('home.trust2Body'),
      metric: isRtl ? 'محطات' : 'Milestones',
      metricLabel: isRtl ? 'المواعيد والتقييم الأكاديمي' : 'Deadlines & VPD',
    },
    {
      icon: Languages,
      title: t('home.trust3'),
      body: t('home.trust3Body'),
      metric: 'A1 – C1',
      metricLabel: isRtl ? 'معيار الإطار الأوروبي' : 'CEFR Standard',
    },
    {
      icon: Award,
      title: t('home.trust4'),
      body: t('home.trust4Body'),
      metric: isRtl ? 'ثنائي' : 'Bilateral',
      metricLabel: isRtl ? 'مسارات أكاديمية معتمدة' : 'Academic Pathways',
    },
  ];

  return (
    <section
      id="trust-strip"
      className="relative border-y border-brand-border/70 bg-brand-surface py-14 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Card3D key={item.title} className="h-full">
                <div className="flex h-full flex-col justify-between rounded-3xl border border-brand-border/70 bg-brand-page p-6 shadow-xs transition-colors hover:border-brand-accent/30 sm:p-7">
                  <div>
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-purple-soft font-bold text-brand-primary">
                        <Icon className="h-6 w-6 stroke-[1.8]" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-accent">
                        {item.metric}
                      </span>
                    </div>
                    <h2 className="mb-2 text-base font-bold leading-snug text-brand-primary sm:text-lg">
                      {item.title}
                    </h2>
                    <p className="text-xs leading-relaxed text-brand-muted sm:text-sm">
                      {item.body}
                    </p>
                  </div>
                  <div className="mt-5 flex items-center gap-1.5 border-t border-brand-border/40 pt-4 text-[11px] font-semibold text-brand-primary">
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>{item.metricLabel}</span>
                  </div>
                </div>
              </Card3D>
            );
          })}
        </div>
      </div>
    </section>
  );
};
