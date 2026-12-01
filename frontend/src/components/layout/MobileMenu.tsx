import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Globe, LogOut, User } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { useAuth } from '../../context/AuthContext';

interface MobileMenuProps {
  lang: string;
  open: boolean;
  onClose: () => void;
}

export const MobileMenu: React.FC<MobileMenuProps> = ({ lang, open, onClose }) => {
  const { t } = useTranslation();
  const { switchLanguage } = useLanguage();
  const { isAuthenticated, user, openLogin, logout } = useAuth();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const links = [
    ['home', `/${lang}`],
    ['about', `/${lang}/about`],
    ['catalog', `/${lang}/courses`],
    ['services', `/${lang}/services`],
    ['partnerships', `/${lang}/partnerships`],
    ['contact', `/${lang}/contact`],
  ] as const;

  return (
    <nav
      className="lg:hidden border-t border-brand-border bg-white px-4 py-3 text-brand-text shadow-card"
      aria-label={t('nav.menu', 'Menu')}
    >
      <div className="space-y-1">
        {links.map(([key, href]) => (
          <Link
            key={key}
            to={href}
            onClick={onClose}
            className="flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-brand-text hover:bg-brand-purple-soft/40 hover:text-brand-primary"
          >
            {t(`nav.${key}`)}
          </Link>
        ))}
      </div>

      <div className="mt-3 space-y-2 border-t border-brand-border pt-3">
        <button
          type="button"
          onClick={() => {
            switchLanguage(lang === 'en' ? 'ar' : 'en');
            onClose();
          }}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-brand-border bg-brand-page px-3 text-sm font-bold text-brand-primary hover:bg-brand-purple-soft/60"
        >
          <Globe className="h-4 w-4" aria-hidden="true" />
          <span>{lang === 'en' ? 'العربية' : 'English'}</span>
        </button>

        {isAuthenticated ? (
          <div className="flex items-center gap-2">
            <Link
              to={`/${lang}/profile`}
              onClick={onClose}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-brand-purple-soft px-3 text-sm font-semibold text-brand-primary"
            >
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{user?.email || t('nav.profile')}</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                onClose();
              }}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-brand-border text-brand-primary"
              aria-label={t('auth.logout')}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onClose();
              openLogin();
            }}
            className="flex min-h-[44px] w-full items-center justify-center rounded-button border border-brand-primary/30 bg-white px-4 text-sm font-bold text-brand-primary hover:bg-brand-purple-soft/40"
          >
            {t('auth.login')}
          </button>
        )}

        <Link
          to={`/${lang}/courses`}
          onClick={onClose}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-button bg-brand-gradient px-4 text-sm font-bold text-white shadow-sm"
        >
          <span>{t('hero.explore')}</span>
          <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
};
