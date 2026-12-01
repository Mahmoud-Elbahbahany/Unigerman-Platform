import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

type Props = { open: boolean; onClose: () => void };

export const PlacementModal: React.FC<Props> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<{
    experience: string | null;
    goal: string | null;
    timeline: string | null;
  }>({ experience: null, goal: null, timeline: null });

  const close = () => {
    setStep(1);
    setAnswers({ experience: null, goal: null, timeline: null });
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!open) return null;

  const handleSelectOption = (key: 'experience' | 'goal' | 'timeline', val: string) => {
    setAnswers((prev) => ({ ...prev, [key]: val }));
    setStep((prev) => (prev < 3 ? prev + 1 : 4));
  };

  const getRecommendation = () => {
    if (answers.experience === 'zero') {
      return {
        levelEn: 'CEFR A1 — Complete Beginner',
        levelAr: 'المستوى المبتدئ الأول — تأسيس كامل',
        courseTitleEn: 'German Language Intensive Track (A1 – B2)',
        courseTitleAr: 'المسار المكثف للغة الألمانية (مبتدئ إلى فوق متوسط)',
        summaryEn:
          'Start from the German alphabet and phonetics to reach conversational B2 fluency. Includes Goethe exam drills.',
        summaryAr:
          'ابدأ من الحروف والصوتيات الألمانية وصولاً إلى الطلاقة الأكاديمية مع تدريبات امتحانات جوته.',
      };
    }
    if (answers.experience === 'a1_basics') {
      return {
        levelEn: 'CEFR A2 — Elementary German',
        levelAr: 'المستوى التأسيسي الثاني — قواعد ومحادثة أساسية',
        courseTitleEn: 'German Language Intensive Track (A1 – B2)',
        courseTitleAr: 'المسار المكثف للغة الألمانية',
        summaryEn:
          'Consolidate core grammar cases and transition into intermediate conversation and university reading.',
        summaryAr:
          'ترسيخ القواعد الأساسية والانتقال السلس إلى المحادثة المتوسطة والقراءة الأكاديمية.',
      };
    }
    if (answers.experience === 'conversational_b1' || answers.goal === 'medical') {
      return {
        levelEn: 'CEFR B2 / C1 — Academic & Professional Fluency',
        levelAr: 'المستوى المتقدم — الجاهزية الأكاديمية والمهنية',
        courseTitleEn: 'Complete Language Support Program (A1 to C1)',
        courseTitleAr: 'برنامج الدعم اللغوي المتكامل حتى المستوى المتقدم',
        summaryEn:
          'Targeted preparation for TestDaF 4x4 or Goethe C1 required for German-taught degrees and medical Approbation.',
        summaryAr:
          'تحضير متخصص لاختبارات القبول الجامعي والمعادلة الطبية باللغة الألمانية.',
      };
    }
    return {
      levelEn: 'Diagnostic Placement Recommended',
      levelAr: 'يوصى بتقييم تشخيصي رسمي فردي',
      courseTitleEn: 'German Proficiency Assessment & Placement',
      courseTitleAr: 'تقييم تحديد المستوى الأكاديمي في الألمانية',
      summaryEn:
        'Take our 45-minute written diagnostic and 15-minute live speaking evaluation with a Goethe-certified instructor.',
      summaryAr:
        'احجز تقييماً تحريرياً وشفوياً مباشراً مع معلم معتمد لتحديد المسار الأنسب لك بدقة.',
    };
  };

  const rec = getRecommendation();

  const q1Options = isRtl
    ? [
        { id: 'zero', text: 'لا توجد خبرة سابقة (مبتدئ تماماً)' },
        { id: 'a1_basics', text: 'أعرف التحيات والعبارات البسيطة' },
        { id: 'a2_basic', text: 'أستطيع خوض محادثات يومية بسيطة' },
        { id: 'conversational_b1', text: 'أتحدث بطلاقة متوسطة وأستعد للجامعة' },
      ]
    : [
        { id: 'zero', text: 'No prior experience (Complete Beginner)' },
        { id: 'a1_basics', text: 'I know basic greetings & simple phrases (A1)' },
        { id: 'a2_basic', text: 'I can handle everyday conversations (A2)' },
        { id: 'conversational_b1', text: 'Intermediate speaker preparing for university (B1+)' },
      ];

  const q2Options = isRtl
    ? [
        { id: 'bachelor', text: 'دراسة البكالوريوس أو السنة التحضيرية في ألمانيا' },
        { id: 'master', text: 'دراسة الماجستير في جامعة ألمانية حكومية' },
        { id: 'medical', text: 'المعادلة الطبية والعمل للأطباء والصيادلة' },
        { id: 'job', text: 'فرص العمل والتدريب المهني في ألمانيا' },
      ]
    : [
        { id: 'bachelor', text: 'Bachelor’s Degree or Studienkolleg in Germany' },
        { id: 'master', text: 'Master’s Degree at a Public German University' },
        { id: 'medical', text: 'Medical Approbation / Healthcare Pathway' },
        { id: 'job', text: 'Career Mobility & Vocational Training (Ausbildung)' },
      ];

  const q3Options = isRtl
    ? [
        { id: 'urgent', text: 'خلال ٣ إلى ٦ أشهر (مسار مكثف)' },
        { id: 'standard', text: 'خلال ٦ إلى ١٢ شهراً (مسار قياسي)' },
        { id: 'long_term', text: 'أكثر من عام (تخطيط مبكر)' },
      ]
    : [
        { id: 'urgent', text: 'Within 3–6 months (Intensive Track)' },
        { id: 'standard', text: 'Within 6–12 months (Standard Track)' },
        { id: 'long_term', text: '12+ months (Early Academic Planning)' },
      ];

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        className="fixed inset-0 bg-brand-deep/70 backdrop-blur-sm transition-opacity"
        onClick={close}
        aria-hidden="true"
      />
      <div className="flex min-h-screen items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="placement-title"
          className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-brand-border bg-white text-start text-brand-text shadow-elevated"
        >
          <div className="relative bg-brand-deep p-6 text-white sm:p-7">
            <button
              type="button"
              onClick={close}
              aria-label={t('placement.close')}
              className="absolute end-5 top-5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand-accent/30 bg-brand-accent/20 px-3 py-1 text-xs font-bold text-brand-accent-soft">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isRtl ? 'تقييم سريع للمستوى' : 'Interactive Diagnostic'}</span>
            </div>

            <h2 id="placement-title" className="text-xl font-black leading-tight text-white sm:text-2xl">
              {t('hero.discover')}
            </h2>
            <p className="mt-1 text-xs text-brand-purple-soft/80 sm:text-sm">
              {isRtl
                ? 'أجب عن ٣ أسئلة سريعة لنرشح لك المسار الأنسب في الألمانية.'
                : 'Answer 3 quick questions to get your tailored German CEFR track recommendation.'}
            </p>

            <div className="mt-5 flex items-center gap-2">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 flex-1 rounded-full transition-all ${
                    step >= s ? 'bg-brand-accent' : 'bg-white/20'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            {step === 1 && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-brand-primary sm:text-base">
                  {isRtl ? '١. ما هو مستواك الحالي في اللغة الألمانية؟' : '1. What is your current German experience?'}
                </h3>
                <div className="space-y-2.5">
                  {q1Options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption('experience', opt.id)}
                      className="group flex min-h-[44px] w-full items-center justify-between rounded-2xl border border-brand-border bg-white p-4 text-start text-xs font-semibold text-brand-primary transition-colors hover:border-brand-accent hover:bg-brand-accent-soft/40 sm:text-sm"
                    >
                      <span>{opt.text}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-brand-muted transition-transform group-hover:translate-x-1 group-hover:text-brand-accent rtl-flip" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-brand-primary sm:text-base">
                  {isRtl ? '٢. ما هو هدفك الرئيسي من تعلم الألمانية؟' : '2. What is your primary goal in Germany?'}
                </h3>
                <div className="space-y-2.5">
                  {q2Options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption('goal', opt.id)}
                      className="group flex min-h-[44px] w-full items-center justify-between rounded-2xl border border-brand-border bg-white p-4 text-start text-xs font-semibold text-brand-primary transition-colors hover:border-brand-accent hover:bg-brand-accent-soft/40 sm:text-sm"
                    >
                      <span>{opt.text}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-brand-muted transition-transform group-hover:translate-x-1 group-hover:text-brand-accent rtl-flip" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-brand-primary sm:text-base">
                  {isRtl ? '٣. ما هو جدولك الزمني المستهدف للسفر أو التقديم؟' : '3. What is your target application timeline?'}
                </h3>
                <div className="space-y-2.5">
                  {q3Options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption('timeline', opt.id)}
                      className="group flex min-h-[44px] w-full items-center justify-between rounded-2xl border border-brand-border bg-white p-4 text-start text-xs font-semibold text-brand-primary transition-colors hover:border-brand-accent hover:bg-brand-accent-soft/40 sm:text-sm"
                    >
                      <span>{opt.text}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-brand-muted transition-transform group-hover:translate-x-1 group-hover:text-brand-accent rtl-flip" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-6" role="status">
                <div className="rounded-2xl border border-brand-border bg-brand-purple-soft/60 p-5">
                  <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                    {t('placement.result')}
                  </span>
                  <h3 className="text-lg font-black text-brand-primary sm:text-xl">
                    {isRtl ? rec.levelAr : rec.levelEn}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-brand-muted sm:text-sm">
                    {isRtl ? rec.summaryAr : rec.summaryEn}
                  </p>
                </div>

                <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-brand-border bg-white p-4 shadow-sm sm:flex-row sm:items-center">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-brand-muted">
                      {isRtl ? 'المسار المقترح' : 'Recommended Track'}
                    </span>
                    <h4 className="text-sm font-bold text-brand-primary">
                      {isRtl ? rec.courseTitleAr : rec.courseTitleEn}
                    </h4>
                  </div>

                  <Link
                    to={`/${lang}/courses`}
                    onClick={close}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-button bg-brand-gradient px-4 text-sm font-bold text-white shadow-sm"
                  >
                    <span>{t('hero.explore')}</span>
                    <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
                  </Link>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setAnswers({ experience: null, goal: null, timeline: null });
                    }}
                    className="min-h-[44px] text-xs font-semibold text-brand-muted transition-colors hover:text-brand-primary"
                  >
                    {isRtl ? 'إعادة التقييم' : 'Retake Diagnostic'}
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="min-h-[44px] text-xs font-bold text-brand-primary transition-colors hover:text-brand-accent"
                  >
                    {t('placement.close')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
