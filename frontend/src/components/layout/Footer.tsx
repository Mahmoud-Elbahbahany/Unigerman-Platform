import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

const PHONE = '+20 10 9282 0287';
const EMAIL = 'info@unigerman.education';

export const Footer: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useLanguage();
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

  const legal = [
    { to: href('/privacy-policy'), label: t('legal.privacyTitle') },
    { to: href('/refund-policy'), label: t('legal.refundTitle') },
    { to: href('/terms'), label: t('legal.termsTitle') },
  ];

  return (
    <footer className="mt-auto border-t border-brand-primary/40 bg-brand-deep pt-16 pb-12 text-start text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div className="space-y-5 md:col-span-2">
          <Link to={href('')} className="inline-flex items-center gap-3">
            <span className="rounded-xl bg-white p-1.5">
              <img src="/images/logo.jpg" alt="" width={44} height={44} className="h-11 w-11 object-cover" />
            </span>
            <span>
              <span className="block text-2xl font-black tracking-tight text-white">UniGerman</span>
              <span className="text-xs font-semibold uppercase tracking-widest text-brand-purple-soft/70">Egypt • مصر</span>
            </span>
          </Link>
          <p className="max-w-md text-sm leading-relaxed text-brand-purple-soft/80">{t('footer.monetaryNotice')}</p>
          <div className="space-y-3 text-xs text-brand-purple-soft/85">
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
              <span><span className="block font-bold text-white">New Cairo</span>Block 53, Capital Mall, 2nd Floor, First District, New Cairo</span>
            </p>
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
              <span><span className="block font-bold text-white">Maadi</span>4H/4 Salem Abdelsalam St, El Laselky, Maadi, Cairo</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
              <a className="font-mono hover:text-white" href={`tel:${PHONE.replace(/\s+/g, '')}`}>{PHONE}</a>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
              <a className="hover:text-white" href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </p>
          </div>
        </div>
        <nav aria-label="Platform">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">{t('nav.home')}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {platform.map((item) => (
              <li key={item.to}>
                <Link className="inline-flex min-h-6 text-brand-purple-soft/70 hover:text-white" to={item.to}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">{t('legal.termsTitle')}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {legal.map((item) => (
              <li key={item.to}>
                <Link className="inline-flex min-h-6 text-brand-purple-soft/70 hover:text-white" to={item.to}>{item.label}</Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-brand-purple-soft/60">{t('footer.copyright')}</p>
        </nav>
      </div>
    </footer>
  );
};
