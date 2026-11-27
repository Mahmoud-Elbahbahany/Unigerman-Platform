import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../hooks/useLanguage';
import { LanguageSwitcher } from './LanguageSwitcher';
import { CartBadge } from '../cart/CartBadge';
import { CartDrawer } from '../cart/CartDrawer';
import { GraduationCap } from 'lucide-react';

export const Header: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useLanguage();

  return (
    <>
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 min-h-[64px]">
            {/* Logo & Brand Title */}
            <Link
              to={`/${lang}`}
              className="flex items-center gap-2.5 text-primary-600 hover:text-primary-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg p-1 min-h-[44px]"
              aria-label="UniGerman Platform Home"
            >
              <div className="w-10 h-10 rounded-lg bg-primary-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <GraduationCap className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-lg leading-tight tracking-tight text-gray-900">
                  UniGerman
                </span>
                <span className="text-[11px] text-gray-500 font-medium">
                  {lang === 'ar' ? 'منصة الدراسة بألمانيا' : 'Study in Germany'}
                </span>
              </div>
            </Link>

            {/* Navigation & Controls */}
            <div className="flex items-center gap-3">
              <Link
                to={`/${lang}`}
                className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors hidden sm:inline-flex items-center min-h-[44px] px-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {t('nav.catalog')}
              </Link>
              <CartBadge />
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </header>
      <CartDrawer />
    </>
  );
};
