import React, { useState } from 'react';
import { CheckCircle, Clock, FileText, Search, Send } from 'lucide-react';
import { Card3D } from '../common/Card3D';
import { useLanguage } from '../../hooks/useLanguage';

export const HowItWorks: React.FC = () => {
  const { isRtl } = useLanguage();
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      num: '01',
      icon: Search,
      title: isRtl ? 'تقييم المؤهل وتحديد المسار' : 'Eligibility & Profile Audit',
      desc: isRtl
        ? 'نراجع شهاداتك ومستوى لغتك لنحدد لك المسار الأكاديمي الأنسب في ألمانيا.'
        : 'We review your academic credentials and language level to map your ideal German pathway.',
      timeline: isRtl ? 'الأسبوع ١' : 'Week 1',
      details: isRtl
        ? 'مراجعة شاملة لشهادات الثانوية العامة أو البكالوريوس وفق قاعدة بيانات أنابين.'
        : 'Comprehensive review of Thanaweya Amma or Bachelor transcripts against Anabin databases.',
    },
    {
      num: '02',
      icon: CheckCircle,
      title: isRtl ? 'اختيار الجامعات والمسار اللغوي' : 'University & Language Matching',
      desc: isRtl
        ? 'نختار لك الجامعات الحكومية المناسبة ونبدأ معك المسار اللغوي المطلوب.'
        : 'Selecting targeted degree programs across public tuition-free German universities.',
      timeline: isRtl ? 'الأسبوع ٢' : 'Week 2',
      details: isRtl
        ? 'قائمة مختصرة من البرامج المعتمدة مع خطة دراسة اللغة حتى المستوى المطلوب.'
        : 'Selecting targeted degree programs across public tuition-free German universities.',
    },
    {
      num: '03',
      icon: FileText,
      title: isRtl ? 'التقديم وتوثيق المستندات' : 'Application & VPD Submission',
      desc: isRtl
        ? 'نتولى تجهيز ملف التقديم عبر Uni-Assist والترجمة المعتمدة وخطابات الدافع.'
        : 'We handle your Uni-Assist VPD dossier, certified translations, and motivation letters.',
      timeline: isRtl ? 'الأسابيع ٣–٦' : 'Weeks 3–6',
      details: isRtl
        ? 'تقديم طلبات VPD وإعداد السيرة الذاتية الألمانية Europass ومراجعة خطاب الدافع.'
        : 'Uni-Assist VPD submission, certified translations, Europass CV, and motivation letter review.',
    },
    {
      num: '04',
      icon: Send,
      title: isRtl ? 'التأشيرة وضمان السكن' : 'Visa & Pre-Departure Setup',
      desc: isRtl
        ? 'نرافقك في ملف السفارة الألمانية والحساب المغلق وتأمين السكن قبل السفر.'
        : 'Complete German Embassy Cairo visa prep, blocked account setup, and confirmed housing.',
      timeline: isRtl ? 'قبل السفر' : 'Pre-Departure',
      details: isRtl
        ? 'إعداد ملف السفارة بالقاهرة وفتح الحساب المغلق وتأكيد السكن الطلابي المسجل.'
        : 'Embassy Cairo visa file preparation, blocked account setup, and confirmed student housing.',
    },
  ];

  return (
    <section className="relative border-t border-brand-border/60 bg-brand-surface py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center sm:mb-16">
          <span className="mb-3 inline-flex items-center rounded-full border border-brand-accent/20 bg-brand-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent">
            {isRtl ? 'آلية العمل' : 'How It Works'}
          </span>
          <h2 className="text-3xl font-black leading-tight tracking-tight text-brand-primary sm:text-4xl md:text-5xl">
            {isRtl ? 'خطوات واضحة من البداية حتى السفر' : 'Your 4-Step Pathway to Germany'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-brand-muted sm:text-base">
            {isRtl
              ? 'عملية منظمة وشفافة تزيل التعقيد الإداري وتضعك على الطريق الصحيح منذ اليوم الأول.'
              : 'A structured, transparent workflow that removes administrative guesswork from day one.'}
          </p>
        </div>

        <div className="relative mb-12 hidden lg:block">
          <div className="h-1 w-full overflow-hidden rounded-full bg-brand-border/60">
            <div
              className="h-full rounded-full bg-brand-gradient transition-all duration-500"
              style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4 sm:gap-7">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isActive = activeStep === index;

            return (
              <Card3D key={step.num} className="h-full">
                <button
                  type="button"
                  onMouseEnter={() => setActiveStep(index)}
                  onFocus={() => setActiveStep(index)}
                  onClick={() => setActiveStep(index)}
                  className={`relative flex h-full w-full flex-col justify-between rounded-3xl border p-7 text-start transition-colors duration-300 ${
                    isActive
                      ? 'border-brand-accent bg-brand-primary text-white shadow-card-hover'
                      : 'border-brand-border/70 bg-brand-page text-brand-text hover:border-brand-primary/30'
                  }`}
                >
                  <div>
                    <div className="mb-6 flex items-center justify-between">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl font-bold transition-colors ${
                          isActive
                            ? 'bg-brand-gradient text-white shadow-md'
                            : 'bg-brand-purple-soft text-brand-primary'
                        }`}
                      >
                        <Icon className="h-6 w-6 stroke-[2]" aria-hidden="true" />
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            isActive
                              ? 'bg-white/15 text-brand-accent-soft'
                              : 'bg-brand-purple-soft text-brand-muted'
                          }`}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>{step.timeline}</span>
                        </span>
                        <span
                          className={`text-2xl font-black ${
                            isActive ? 'text-white/30' : 'text-brand-primary/20'
                          }`}
                        >
                          {step.num}
                        </span>
                      </div>
                    </div>

                    <h3
                      className={`mb-2.5 text-lg font-bold leading-snug ${
                        isActive ? 'text-white' : 'text-brand-primary'
                      }`}
                    >
                      {step.title}
                    </h3>

                    <p
                      className={`mb-4 text-xs leading-relaxed sm:text-sm ${
                        isActive ? 'text-brand-purple-soft/90' : 'text-brand-muted'
                      }`}
                    >
                      {step.desc}
                    </p>

                    <div
                      className={`rounded-xl border p-3 text-xs font-medium ${
                        isActive
                          ? 'border-white/15 bg-white/10 text-brand-purple-soft'
                          : 'border-brand-border/60 bg-white text-brand-text'
                      }`}
                    >
                      <strong className="mb-0.5 block text-brand-accent">
                        {isRtl ? 'المخرجات:' : 'Milestone:'}
                      </strong>
                      {step.details}
                    </div>
                  </div>
                </button>
              </Card3D>
            );
          })}
        </div>
      </div>
    </section>
  );
};
