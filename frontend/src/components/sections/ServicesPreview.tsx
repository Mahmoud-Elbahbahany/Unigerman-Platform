import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  FileCheck,
  FileText,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { Card3D } from '../common/Card3D';

export const ServicesPreview: React.FC<{ lang: string }> = ({ lang }) => {
  const isRtl = lang === 'ar';

  const services = [
    {
      id: 'study',
      icon: GraduationCap,
      badge: isRtl ? 'خدمة أساسية' : 'Core Service',
      title: isRtl ? 'إرشاد الدراسة في ألمانيا' : 'Study in Germany Guidance',
      desc: isRtl
        ? 'خارطة طريق متكاملة لطلاب البكالوريوس والماجستير والسنة التحضيرية في الجامعات الألمانية المعتمدة.'
        : 'Comprehensive roadmap for Egyptian students pursuing Bachelor’s, Master’s, or preparatory Studienkolleg programs at accredited German universities.',
      highlights: isRtl
        ? [
            'ترشيح الجامعات والتخصصات المناسبة',
            'تقييم الجامعات الحكومية المجانية',
            'جدول زمني منظم للتقديم والقبول',
          ]
        : [
            'University and degree program matchmaking',
            'Tuition-free public university evaluation',
            'Step-by-step application timelines',
          ],
    },
    {
      id: 'applications',
      icon: FileCheck,
      badge: isRtl ? 'الأكثر طلباً' : 'Popular',
      title: isRtl ? 'التقديم للجامعات و Uni-Assist' : 'University & UniAssist Applications',
      desc: isRtl
        ? 'إدارة متكاملة لملفات التقديم عبر بوابات الجامعات وطلبات التقييم المسبق VPD وتدقيق المستندات.'
        : 'End-to-end management of university portal submissions, Uni-Assist VPD applications, and official credential verifications.',
      highlights: isRtl
        ? [
            'إدارة حساب Uni-Assist وطلبات VPD',
            'مراجعة وتدقيق الشهادات الرسمية',
            'متابعة مواعيد الإغلاق لعدة جامعات',
          ]
        : [
            'Uni-Assist account management & VPD requests',
            'Official document verification checks',
            'Deadline monitoring across multiple universities',
          ],
    },
    {
      id: 'language',
      icon: BookOpen,
      badge: isRtl ? 'برنامج رائد' : 'Flagship Academic',
      title: isRtl ? 'تدريب اللغة الألمانية والإنجليزية' : 'German & English Language Training',
      desc: isRtl
        ? 'دورات لغوية منظمة من A1 إلى C1 وفق الإطار الأوروبي مع التحضير لامتحانات جوته و TestDaF.'
        : 'Structured language courses from A1 to C1 levels, aligned with CEFR standards and official Goethe/TestDaF exam preparation.',
      highlights: isRtl
        ? [
            'منهج تفاعلي معتمد (A1–C1)',
            'دفعات صباحية مكثفة ومسائية مرنة',
            'مجموعات صغيرة بحد أقصى ١٠ طلاب',
          ]
        : [
            'Interactive CEFR-aligned curriculum (A1–C1)',
            'Intensive daytime and flexible evening cohorts',
            'Small cohorts (maximum 10 students)',
          ],
    },
    {
      id: 'documentation',
      icon: FileText,
      badge: isRtl ? 'أساسي' : 'Essential',
      title: isRtl ? 'تجهيز الطالب والمستندات الأكاديمية' : 'Student Preparation & Documentation',
      desc: isRtl
        ? 'إعداد السيرة الذاتية الألمانية Europass وخطابات الدافع وتنسيق الترجمة المعتمدة وتقييم ZAB.'
        : 'Academic CV creation in German Europass format, motivational letters, translation coordination, and ZAB credential evaluation.',
      highlights: isRtl
        ? [
            'سيرة ذاتية ألمانية قياسية (Lebenslauf)',
            'خطاب دافع مخصص لكل برنامج دراسي',
            'إرشاد معادلة ZAB وتنسيق الترجمة',
          ]
        : [
            'German-standard Tabellarischer Lebenslauf (CV)',
            'Customized Statement of Purpose & Motivation letter',
            'ZAB Statement of Comparability guidance',
          ],
    },
  ];

  return (
    <section className="relative overflow-hidden border-t border-brand-primary bg-brand-deep py-20 text-white sm:py-28">
      <div className="pointer-events-none absolute end-0 top-0 h-[600px] w-[600px] -translate-y-1/2 translate-x-1/3 rounded-full bg-brand-accent/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 start-0 h-[500px] w-[500px] -translate-x-1/4 translate-y-1/3 rounded-full bg-brand-accent-warm/10 blur-3xl" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end sm:mb-16">
          <div className="max-w-2xl text-start">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent-soft">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRtl ? 'خدماتنا الأساسية' : 'Our Core Offerings'}
            </span>
            <h2 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl md:text-5xl">
              {isRtl ? 'حلول تعليمية واستشارية متكاملة' : 'Comprehensive Educational Pathways'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-brand-purple-soft/80 sm:text-base">
              {isRtl
                ? 'من تعلم اللغة الألمانية حتى القبول الجامعي والتأشيرة وضمان السكن في ألمانيا.'
                : 'From German language mastery to university admission, consular visa support, and guaranteed housing.'}
            </p>
          </div>

          <Link
            to={`/${lang}/services`}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-button border border-white/20 bg-white/10 px-5 text-sm font-bold text-white transition-colors hover:bg-white hover:text-brand-primary md:self-end"
          >
            <span>{isRtl ? 'عرض جميع الخدمات' : 'View All Services'}</span>
            <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4 sm:gap-7">
          {services.map((service) => {
            const Icon = service.icon;
            return (
              <Card3D key={service.id} className="h-full">
                <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-brand-deep/80 p-7 text-start text-white shadow-elevated transition-colors hover:border-brand-accent/40 sm:p-8">
                  <div className="pointer-events-none absolute end-0 top-0 h-40 w-40 -translate-y-1/2 translate-x-1/2 rounded-full bg-brand-accent/15 blur-2xl opacity-0 transition-opacity group-hover:opacity-100" />
                  <div className="relative z-10">
                    <div className="mb-6 flex items-center justify-between gap-3">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-md">
                        <Icon className="h-7 w-7 stroke-[2]" aria-hidden="true" />
                      </div>
                      <span className="rounded-full border border-brand-accent/20 bg-brand-accent-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                        {service.badge}
                      </span>
                    </div>

                    <h3 className="mb-3 text-xl font-black leading-snug text-white transition-colors group-hover:text-brand-accent sm:text-2xl">
                      {service.title}
                    </h3>

                    <p className="mb-6 text-sm leading-relaxed text-brand-purple-soft/80">
                      {service.desc}
                    </p>

                    <ul className="mb-6 space-y-2">
                      {service.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2.5 text-xs font-medium sm:text-sm">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                            <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                          </span>
                          <span className="text-brand-purple-soft/90">{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="relative z-10 border-t border-white/10 pt-4">
                    <Link
                      to={`/${lang}/courses`}
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-brand-accent transition-colors hover:text-brand-accent-warm"
                    >
                      <span>{isRtl ? 'استكشف الباقات' : 'Explore Offerings'}</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl-flip" aria-hidden="true" />
                    </Link>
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
