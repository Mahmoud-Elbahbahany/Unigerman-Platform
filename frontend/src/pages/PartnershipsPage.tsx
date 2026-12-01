import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award, Building2, CheckCircle2, ChevronDown, ChevronRight, GraduationCap, Sparkles } from 'lucide-react';
import { INITIAL_AUDIENCE, PartnershipAudience, switchAudience } from '../features/partnerships/audiences';
import { BlueprintStep } from '../features/partnerships/blueprint';
import { InquiryForm } from '../features/partnerships/InquiryForm';

export const PartnershipsPage: React.FC = () => {
  const { lang } = useParams<{ lang: string }>();
  const locale = lang === 'ar' ? 'ar' : 'en';
  const isRtl = locale === 'ar';
  const { t } = useTranslation();
  const [audience, setAudience] = useState<PartnershipAudience>(INITIAL_AUDIENCE);
  const [openStep, setOpenStep] = useState<number | null>(1);
  const steps = t('partnerships.blueprint', { returnObjects: true }) as BlueprintStep[];
  const schools = t('partnerships.school', { returnObjects: true }) as {
    language: string;
    training: string;
    pipeline: string;
    counseling: string;
    assessment: string;
  };

  return (
    <div className="bg-brand-page">
      <section className="relative overflow-hidden bg-brand-deep pb-16 pt-28 text-white sm:pb-20 sm:pt-32">
        <div className="pointer-events-none absolute end-0 top-0 h-96 w-96 rounded-full bg-brand-accent/20 blur-[120px]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-brand-purple-soft/75">
            <Link to={`/${locale}`} className="hover:text-white">{t('nav.home')}</Link>
            <ChevronRight className="h-3.5 w-3.5 rtl-flip" aria-hidden="true" />
            <span className="text-white">{t('nav.partnerships')}</span>
          </nav>

          <div className="max-w-3xl space-y-4 text-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-accent/30 bg-brand-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent-soft">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRtl ? 'التعاون المؤسسي والدرجات المزدوجة' : 'Institutional & Double Degree Programs'}
            </span>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
              {t('partnerships.title')}
            </h1>
            <p className="text-base leading-relaxed text-brand-purple-soft/85 sm:text-lg">
              {isRtl
                ? 'الممثل الرسمي لجامعة MCI في مصر لإنشاء الكليات الألمانية وبرامج الدرجات المزدوجة مع الجامعات والمدارس المصرية.'
                : 'Official representative of MCI in Egypt—building German Faculties, double-degree curricula, and preparatory school pathways.'}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 lg:px-8">
        {/* MCI Official Partner Spotlight */}
        <div className="rounded-3xl border border-brand-border bg-white p-6 text-start shadow-card sm:p-8">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-md">
                <Award className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-accent">
                  {isRtl ? 'شريك استراتيجي رسمي' : 'Official Strategic Partner'}
                </span>
                <h2 className="mt-1 text-xl font-black text-brand-primary sm:text-2xl">
                  {isRtl ? 'الشريك الرسمي لـ MCI في مصر' : 'Official Partner of MCI in Egypt'}
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-brand-muted">
                  {isRtl
                    ? 'تصميم ومواءمة المناهج الألمانية وتبادل أعضاء هيئة التدريس وبرامج البكالوريوس والماجستير المزدوجة.'
                    : 'Joint curriculum alignment, faculty exchange, and internationally accredited double-degree programs between Egyptian and European universities.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Audience Tab Selector */}
        <div role="tablist" className="flex flex-wrap gap-3">
          {(['universities', 'schools'] as const).map((id) => {
            const selected = audience === id;
            const Icon = id === 'universities' ? Building2 : GraduationCap;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-button px-6 text-sm font-bold transition-colors ${
                  selected
                    ? 'bg-brand-primary text-white shadow-card'
                    : 'border border-brand-border bg-white text-brand-primary hover:bg-brand-purple-soft/50'
                }`}
                onClick={() => setAudience(switchAudience(audience, id))}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{t(`partnerships.${id}`)}</span>
              </button>
            );
          })}
        </div>

        {audience === 'universities' ? (
          <ol className="space-y-4">
            {steps.map((step) => {
              const open = openStep === step.order;
              return (
                <li
                  key={step.order}
                  className="overflow-hidden rounded-2xl border border-brand-border bg-white text-start shadow-sm"
                >
                  <button
                    type="button"
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 p-5 text-start font-bold text-brand-primary hover:bg-brand-page"
                    aria-expanded={open}
                    onClick={() => setOpenStep(open ? null : step.order)}
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-purple-soft text-xs font-black text-brand-primary">
                        {step.order}
                      </span>
                      <span className="text-base">{step.order}. {step.title}</span>
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-brand-muted transition-transform ${open ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  <div className="space-y-2 border-t border-brand-border/60 px-5 py-4 text-sm text-brand-muted">
                    <p className="font-medium text-brand-text">{step.summary}</p>
                    <p><strong className="text-brand-primary">{isRtl ? 'المعيار:' : 'Milestone:'}</strong> {step.milestone}</p>
                    <p className="text-xs">{step.planningWindow}</p>
                    {open && (
                      <div className="mt-2 rounded-xl bg-brand-purple-soft/50 p-3 text-xs font-medium text-brand-primary">
                        {step.deliverables}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[schools.language, schools.training, schools.pipeline, schools.counseling, schools.assessment].map(
              (item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-2xl border border-brand-border bg-white p-5 text-start shadow-sm"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <p className="text-sm font-medium text-brand-text">{item}</p>
                </div>
              )
            )}
          </div>
        )}

        <div className="rounded-3xl border border-brand-border bg-white p-6 shadow-card sm:p-8">
          <InquiryForm audience={audience} locale={locale} />
        </div>
      </div>
    </div>
  );
};
