import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GraduationCap, LogIn, LogOut, User as UserIcon } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { LanguageSwitcher } from './LanguageSwitcher';
import { CartBadge } from '../cart/CartBadge';
import { CartDrawer } from '../cart/CartDrawer';
import { useAuth } from '../../context/AuthContext';
import { LoginModal } from '../auth/LoginModal';
import { RegisterModal } from '../auth/RegisterModal';
import { ForgotPasswordModal } from '../auth/ForgotPasswordModal';
import { VerificationBanner } from '../auth/VerificationBanner';

export const Header: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const { isAuthenticated, openLogin, openRegister, logout } = useAuth();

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
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to={`/${lang}`}
                className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors hidden sm:inline-flex items-center min-h-[44px] px-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {t('nav.catalog')}
              </Link>
              <Link
                to={`/${lang}/partnerships`}
                className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors hidden sm:inline-flex items-center min-h-[44px] px-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {t('nav.partnerships')}
              </Link>
              <Link
                to={`/${lang}/contact`}
                className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors hidden sm:inline-flex items-center min-h-[44px] px-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {t('nav.contact')}
              </Link>
              <Link
                to={`/${lang}/services`}
                className="text-sm font-medium text-gray-500 hover:text-primary-600 transition-colors hidden md:inline-flex items-center min-h-[44px] px-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {t('nav.services')}
              </Link>

              {/* Student Auth Triggers */}
              {isAuthenticated ? (
                <div className="flex items-center gap-1 sm:gap-2">
                  <Link
                    to={`/${lang}/profile`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-primary-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-primary-300 transition-colors min-h-[44px]"
                  >
                    <UserIcon className="w-4 h-4 text-primary-600" />
                    <span className="hidden md:inline">{t('auth.profile')}</span>
                  </Link>
                  <button
                    onClick={() => logout()}
                    className="inline-flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-red-600 px-2.5 py-1.5 rounded-lg transition-colors min-h-[44px]"
                    aria-label={t('auth.logout')}
                    title={t('auth.logout')}
                  >
                    <LogOut className="w-4 h-4" />
                    <span className="hidden lg:inline">{t('auth.logout')}</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={openLogin}
                    className="inline-flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-primary-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors min-h-[44px]"
                  >
                    <LogIn className="w-4 h-4 text-gray-500" />
                    <span>{t('auth.login')}</span>
                  </button>
                  <button
                    onClick={openRegister}
                    className="hidden sm:inline-flex items-center text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 px-3.5 py-1.5 rounded-lg transition-colors shadow-xs min-h-[44px]"
                  >
                    {t('auth.register')}
                  </button>
                </div>
              )}

              <CartBadge />
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </header>

      {/* Unverified Email Warning Banner */}
      <VerificationBanner />

      {/* Global Auth Modals */}
      <LoginModal />
      <RegisterModal />
      <ForgotPasswordModal />

      <CartDrawer />
    </>
  );
};
