import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';

export const AboutPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();

  const stats = [
    { icon: Award, value: '5+', label: isRtl ? 'سنوات خبرة أكاديمية' : 'Years of Academic Excellence' },
    { icon: Users, value: '1,000+', label: isRtl ? 'طالب وخريج مصري' : 'Egyptian Students Guided' },
    { icon: Building2, value: '400+', label: isRtl ? 'جامعة ألمانية معتمدة' : 'Accredited German Universities' },
    { icon: GraduationCap, value: '4', label: isRtl ? 'قطاعات خدمات متكاملة' : 'Integrated Service Sectors' },
  ];

  const values = isRtl
    ? [
        { title: 'الدقة الأكاديمية', desc: 'مراجعة دقيقة للشهادات المصرية وفق معايير أنابين ويوني أسيست.' },
        { title: 'الشفافية والنزاهة', desc: 'أسعار ثابتة وواضحة بالجنيه المصري وخطوات تعاقدية موثقة.' },
        { title: 'التميز التربوي', desc: 'مناهج معتمدة وفق الإطار الأوروبي ومجموعات تدريب صغيرة.' },
        { title: 'جسور أكاديمية ثنائية', desc: 'شراكات رسمية مع جامعات ومؤسسات ألمانية رائدة مثل MCI.' },
      ]
    : [
        { title: 'Academic precision', desc: 'Meticulous verification of Egyptian credentials against Anabin and Uni-Assist standards.' },
        { title: 'Transparency and integrity', desc: 'Fixed, transparent EGP pricing with clear contractual milestones.' },
        { title: 'Pedagogical excellence', desc: 'CEFR-aligned German curriculum delivered in interactive small cohorts.' },
        { title: 'Bilateral academic bridges', desc: 'Official partnerships linking Egyptian institutions with German higher education.' },
      ];

  return (
    <article className="bg-brand-page text-brand-text">
      <section className="relative overflow-hidden bg-brand-deep pb-16 pt-28 text-white sm:pb-20 sm:pt-32">
        <div className="pointer-events-none absolute end-0 top-0 h-96 w-96 rounded-full bg-brand-accent/20 blur-[120px]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-brand-purple-soft/75">
            <Link to={`/${lang}`} className="hover:text-white">{t('nav.home')}</Link>
            <ChevronRight className="h-3.5 w-3.5 rtl-flip" aria-hidden="true" />
            <span className="text-white">{t('nav.about')}</span>
          </nav>

          <div className="max-w-3xl space-y-4 text-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-accent/30 bg-brand-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent-soft">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRtl ? 'عن يوني جيرمان مصر' : 'About UniGerman Egypt'}
            </span>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
              {isRtl ? 'عن يوني جيرمان' : 'About UniGerman'}
            </h1>
            <p className="text-base leading-relaxed text-brand-purple-soft/85 sm:text-lg">
              {isRtl
                ? 'جسر أكاديمي ولغوي متكامل يربط الطلاب المصريين بالجامعات الألمانية المعتمدة.'
                : 'A campus pathway from Egypt to German universities—combining Goethe-aligned language instruction, VPD verification, visa readiness, and guaranteed housing.'}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-3xl border border-brand-border bg-white p-6 text-start shadow-card"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-purple-soft text-brand-primary">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <span className="block text-3xl font-black text-brand-primary">{stat.value}</span>
                <span className="mt-1 block text-xs font-semibold text-brand-muted">{stat.label}</span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="overflow-hidden rounded-3xl border border-brand-border bg-white shadow-card lg:col-span-6">
            <img
              src="/images/hero-campus.jpg"
              alt={isRtl ? 'الحرم الجامعي الألماني' : 'German university campus'}
              className="aspect-video w-full object-cover"
            />
          </div>
          <div className="space-y-4 text-start lg:col-span-6">
            <h2 className="text-2xl font-black text-brand-primary sm:text-3xl">
              {isRtl ? 'رسالتنا ورؤيتنا' : 'Our Mission & Vision'}
            </h2>
            <p className="text-sm leading-relaxed text-brand-muted sm:text-base">
              {isRtl
                ? 'نعمل من مقري القاهرة الجديدة والمعادي على تقديم مسار واضح ومنظم لكل طالب يطمح للدراسة في ألمانيا، دون عشوائية أو مفاجآت إجرائية.'
                : 'Operating from our New Cairo and Maadi offices, we empower Egyptian students and partner institutions with structured academic pathways into tuition-free public German universities.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={`/${lang}/courses`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-button bg-brand-gradient px-5 text-sm font-bold text-white shadow-card"
              >
                <span>{t('hero.explore')}</span>
                <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
              </Link>
              <Link
                to={`/${lang}/contact`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-button border border-brand-border bg-white px-5 text-sm font-bold text-brand-primary hover:border-brand-primary"
              >
                <span>{t('nav.contact')}</span>
              </Link>
            </div>
          </div>
        </div>

        <section className="space-y-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-brand-accent" aria-hidden="true" />
            <h2 className="text-2xl font-black text-brand-primary sm:text-3xl">
              {isRtl ? 'قيمنا الأساسية' : 'Values'}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((item) => (
              <div
                key={item.title}
                className="rounded-3xl border border-brand-border bg-white p-6 text-start shadow-card"
              >
                <CheckCircle2 className="mb-3 h-5 w-5 text-emerald-600" aria-hidden="true" />
                <h3 className="mb-2 text-base font-bold text-brand-primary">{item.title}</h3>
                <p className="text-xs leading-relaxed text-brand-muted sm:text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
};
