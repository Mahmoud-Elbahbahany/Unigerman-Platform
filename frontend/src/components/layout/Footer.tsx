import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

const PHONE = '+20 10 9282 0287';
const EMAIL = 'info@unigerman.education';

export const Footer: React.FC = () => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const href = (path: string) => `/${lang}${path}`;

  const platform = [
    { to: href(''), label: t('nav.home') },
    { to: href('/about'), label: t('nav.about') },
    { to: href('/courses'), label: t('nav.catalog') },
    { to: href('/services'), label: t('nav.services') },
    { to: href('/partnerships'), label: t('nav.partnerships') },
    { to: href('/checkout'), label: t('nav.cart') },
    { to: href('/profile'), label: t('nav.profile') },
    { to: href('/contact'), label: t('nav.contact') },
  ];

  const coreServices = [
    { to: href('/services#study'), label: isRtl ? 'الدراسة في ألمانيا' : 'Study in Germany' },
    { to: href('/courses'), label: isRtl ? 'دورات اللغة الألمانية' : 'German Language Courses' },
    { to: href('/services#business'), label: isRtl ? 'الأعمال والمؤسسات' : 'Business & Institutions' },
    { to: href('/partnerships'), label: isRtl ? 'الشراكات الأكاديمية (MCI)' : 'Academic Partnerships (MCI)' },
    { to: href('/services#events'), label: isRtl ? 'المعارض التعليمية' : 'Educational Exhibitions' },
  ];

  const legal = [
    { to: href('/privacy-policy'), label: t('legal.privacyTitle') },
    { to: href('/refund-policy'), label: t('legal.refundTitle') },
    { to: href('/terms'), label: t('legal.termsTitle') },
  ];

  return (
    <footer className="mt-auto border-t border-brand-primary/40 bg-brand-deep pb-12 pt-16 text-start text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-white/10 pb-14 md:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          <div className="space-y-5 lg:col-span-2">
            <Link to={href('')} className="group inline-flex items-center gap-3">
              <span className="rounded-xl bg-white p-1.5 shadow-sm">
                <img src="/images/logo.jpg" alt="" width={44} height={44} className="h-11 w-11 object-cover" />
              </span>
              <span>
                <span className="block text-2xl font-black tracking-tight text-white transition-colors group-hover:text-brand-accent">
                  UniGerman
                </span>
                <span className="text-xs font-semibold uppercase tracking-widest text-brand-purple-soft/70">
                  Egypt • مصر
                </span>
              </span>
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-brand-purple-soft/80">
              {t('footer.monetaryNotice')}
            </p>
            <div className="space-y-3 pt-2 text-xs text-brand-purple-soft/85">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
                <span>
                  <span className="block font-bold text-white">
                    {isRtl ? 'فرع القاهرة الجديدة:' : 'New Cairo Branch:'}
                  </span>
                  {isRtl
                    ? 'بلوك 53، كابيتال مول، الدور الثاني، الحي الأول، القاهرة الجديدة'
                    : 'Block 53, Capital Mall, 2nd Floor, First District, New Cairo'}
                </span>
              </p>
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
                <span>
                  <span className="block font-bold text-white">
                    {isRtl ? 'مركز استشارات المعادي:' : 'Maadi Advisory Hub:'}
                  </span>
                  {isRtl
                    ? '4ح/4 شارع سالم عبد السلام، حي اللاسلكي، المعادي، القاهرة'
                    : '4H/4 Salem Abdelsalam St, El Laselky District, Maadi, Cairo'}
                </span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
                <a className="font-mono transition-colors hover:text-white" href={`tel:${PHONE.replace(/\s+/g, '')}`}>
                  {PHONE}
                </a>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
                <a className="transition-colors hover:text-white" href={`mailto:${EMAIL}`}>
                  {EMAIL}
                </a>
              </p>
            </div>
          </div>

          <nav aria-label={t('footer.platformHeading')}>
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              {t('footer.platformHeading')}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {platform.map((item) => (
                <li key={item.to}>
                  <Link
                    className="inline-flex min-h-6 text-brand-purple-soft/70 transition-colors hover:text-white"
                    to={item.to}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={isRtl ? 'الخدمات الأساسية' : 'Core Services'}>
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              {isRtl ? 'الخدمات الأساسية' : 'Core Services'}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {coreServices.map((item) => (
                <li key={item.label}>
                  <Link
                    className="inline-flex min-h-6 text-brand-purple-soft/70 transition-colors hover:text-white"
                    to={item.to}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t('footer.legalHeading')}>
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              {t('footer.legalHeading')}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {legal.map((item) => (
                <li key={item.to}>
                  <Link
                    className="inline-flex min-h-6 text-brand-purple-soft/70 transition-colors hover:text-white"
                    to={item.to}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="pt-5">
              <span className="mb-1 block text-xs text-brand-purple-soft/60">
                Website Language / لغة الموقع
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-accent">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isRtl ? 'اللغة العربية (RTL)' : 'English Edition (LTR)'}</span>
              </span>
            </div>
          </nav>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 pt-8 text-xs text-brand-purple-soft/60 sm:flex-row">
          <p>{t('footer.copyright')}</p>
          <p className="text-center sm:text-end">{t('footer.monetaryNotice')}</p>
        </div>
      </div>
    </footer>
  );
};
