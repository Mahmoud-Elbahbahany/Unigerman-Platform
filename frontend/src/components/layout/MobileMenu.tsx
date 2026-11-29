import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface MobileMenuProps {
  lang: string;
  open: boolean;
  onClose: () => void;
}

export const MobileMenu: React.FC<MobileMenuProps> = ({ lang, open, onClose }) => {
  const { t } = useTranslation();
  if (!open) return null;
  const links = [
    ['catalog', `/${lang}/courses`],
    ['about', `/${lang}/about`],
    ['services', `/${lang}/services`],
    ['partnerships', `/${lang}/partnerships`],
    ['contact', `/${lang}/contact`],
  ] as const;
  return (
    <nav className="sm:hidden border-t border-brand-border bg-white px-4 py-2" aria-label={t('nav.menu', 'Menu')}>
      {links.map(([key, href]) => (
        <Link key={key} to={href} onClick={onClose} className="flex min-h-[44px] items-center text-sm font-medium">
          {t(`nav.${key}`)}
        </Link>
      ))}
    </nav>
  );
};
