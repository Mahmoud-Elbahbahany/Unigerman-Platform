import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export const AboutPreview: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  const isRtl = lang === 'ar';

  const checks = isRtl
    ? [
        'جامعات ألمانية حكومية مجانية',
        'تحضير اختبارات جوته و TestDaF',
        'ضمان تسجيل السكن (Anmeldung)',
        'تجهيز ملف السفارة الألمانية بالقاهرة',
      ]
    : [
        'No Tuition German Unis',
        'Goethe & TestDaF Prep',
        'Anmeldung Guarantee',
        'Embassy Cairo Visa Prep',
      ];

  return (
    <section className="relative overflow-hidden bg-brand-page py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="relative order-2 lg:order-1 lg:col-span-6">
            <div className="relative mx-auto max-w-lg lg:max-w-none">
              <div className="overflow-hidden rounded-[32px] border-2 border-white bg-brand-deep shadow-elevated">
                <img
                  src="/images/germany-campus.jpg"
                  alt={isRtl ? 'حرم جامعة ألمانية' : 'German university campus environment'}
                  width={640}
                  height={384}
                  className="h-80 w-full object-cover sm:h-96"
                />
              </div>

              <div className="absolute -bottom-10 -end-6 hidden h-48 w-52 overflow-hidden rounded-3xl border-4 border-white shadow-elevated sm:-bottom-12 sm:-end-10 sm:block sm:h-56 sm:w-64">
                <img
                  src="/images/student-advising.jpg"
                  alt={isRtl ? 'مكتب الاستشارات بالقاهرة' : 'Student advisory session'}
                  width={256}
                  height={224}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-brand-deep/30" />
                <div className="absolute inset-x-3 bottom-3 text-[11px] font-bold text-white">
                  {isRtl ? 'مكتب استشارات القاهرة' : 'Cairo Advisory Office'}
                </div>
              </div>

              <div className="absolute -start-4 -top-6 max-w-[200px] rounded-2xl border border-white/80 bg-white/95 p-4 shadow-card backdrop-blur-md sm:-start-6 sm:-top-8">
                <span className="block text-3xl font-black text-brand-primary">400+</span>
                <span className="text-xs font-bold text-brand-muted">
                  {isRtl ? 'جامعة ألمانية معتمدة' : 'Accredited German Universities'}
                </span>
              </div>
            </div>
          </div>

          <div className="order-1 space-y-6 text-start lg:order-2 lg:col-span-6">
            <span className="inline-flex items-center rounded-full border border-brand-accent/20 bg-brand-accent-soft px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent">
              {t('home.about')}
            </span>

            <h2 className="text-3xl font-black leading-[1.15] tracking-tight text-brand-primary sm:text-4xl md:text-5xl">
              {isRtl
                ? 'تمكين الطلاب المصريين من النجاح الأكاديمي في ألمانيا'
                : 'Empowering Egyptian Students for Global Academic Success'}
            </h2>

            <p className="text-base leading-relaxed text-brand-muted sm:text-lg">
              {isRtl
                ? 'يتطلب التقديم للجامعات الألمانية دقة متناهية. تزيل يوني جيرمان العقبات الإجرائية بدءاً من التقييم المسبق VPD وحتى ضمان السكن المسجل.'
                : 'Navigating German university admissions requires precision. UniGerman eliminates procedural hurdles—from Uni-Assist preliminary review documentation (VPD) to guaranteed city-registered housing.'}
            </p>

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
              {checks.map((label) => (
                <div
                  key={label}
                  className="flex items-center gap-2.5 rounded-xl border border-brand-border/60 bg-white p-3 shadow-sm"
                >
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span className="text-xs font-bold text-brand-primary sm:text-sm">{label}</span>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <Link
                to={`/${lang}/about`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-button bg-brand-primary px-6 text-sm font-bold text-white shadow-card transition-colors hover:bg-brand-deep"
              >
                <span>{isRtl ? 'تعرّف على المزيد عنا' : 'Learn More About Us'}</span>
                <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
