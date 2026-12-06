import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Globe, LogOut, Menu, ShoppingBag, User, X } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../store/cartStore';
import { CartDrawer } from '../cart/CartDrawer';
import { LoginModal } from '../auth/LoginModal';
import { RegisterModal } from '../auth/RegisterModal';
import { ForgotPasswordModal } from '../auth/ForgotPasswordModal';
import { VerificationBanner } from '../auth/VerificationBanner';
import { MobileMenu } from './MobileMenu';

export const Header: React.FC = () => {
  const { t } = useTranslation();
  const { lang, switchLanguage } = useLanguage();
  const { pathname } = useLocation();
  const onHome = pathname === `/${lang}` || pathname === `/${lang}/`;
  const { isAuthenticated, user, openLogin, logout } = useAuth();
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleLogout = async () => {
    setLogoutError(null);
    try {
      await logout();
    } catch {
      setLogoutError(t('auth.logoutFailed', 'Could not sign out. Please try again.'));
    }
  };
  const { totalItems, openDrawer } = useCart();
  const [scrolled, setScrolled] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const light = onHome && !scrolled;

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const links = [
    { to: `/${lang}`, label: t('nav.home'), end: true },
    { to: `/${lang}/about`, label: t('nav.about'), end: false },
    { to: `/${lang}/courses`, label: t('nav.catalog'), end: false },
    { to: `/${lang}/services`, label: t('nav.services'), end: false },
    { to: `/${lang}/partnerships`, label: t('nav.partnerships'), end: false },
    { to: `/${lang}/contact`, label: t('nav.contact'), end: false },
  ];

  const chip = light
    ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
    : 'border-brand-border bg-brand-page text-brand-primary hover:bg-brand-purple-soft/60';

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
          light
            ? 'border-b border-transparent bg-transparent py-4 sm:py-6'
            : 'border-b border-brand-border/80 bg-white/95 py-3 shadow-card backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to={`/${lang}`}
            className="group flex shrink-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            aria-label={lang === 'ar' ? 'الصفحة الرئيسية ليوني جيرمان مصر' : 'UniGerman Egypt Home'}
          >
            <span className={`rounded-xl border p-1 shadow-sm ${light ? 'border-white/40 bg-white/90' : 'border-brand-border/60 bg-white'}`}>
              <img src="/images/logo.jpg" alt="" width={44} height={44} className="h-10 w-10 object-cover sm:h-11 sm:w-11" />
            </span>
            <span className="flex flex-col">
              <span className={`text-lg font-extrabold leading-none tracking-tight sm:text-xl ${light ? 'text-white' : 'text-brand-primary'}`}>
                UniGerman
              </span>
              <span className={`mt-0.5 text-[10px] font-semibold uppercase tracking-wider sm:text-xs ${light ? 'text-brand-accent-soft/85' : 'text-brand-muted'}`}>
                Egypt • مصر
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold xl:px-3 ${
                    light
                      ? isActive
                        ? 'bg-white/15 text-white'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                      : isActive
                        ? 'bg-brand-purple-soft/80 font-bold text-brand-primary'
                        : 'text-brand-text/80 hover:bg-brand-purple-soft/40 hover:text-brand-primary'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => switchLanguage(lang === 'en' ? 'ar' : 'en')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold ${chip}`}
              aria-label={lang === 'en' ? 'Switch language to العربية' : 'التبديل إلى اللغة الإنجليزية'}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'en' ? 'العربية' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={openDrawer}
              className={`relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border p-2.5 ${chip}`}
              aria-label={t('cart.title')}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {totalItems > 0 && (
                <span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-black text-white">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </button>
            {isAuthenticated ? (
              <div className={`flex items-center gap-2 border-s ps-2 ${light ? 'border-white/20' : 'border-brand-border'}`}>
                <Link
                  to={`/${lang}/dashboard`}
                  className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-xs font-semibold ${light ? 'bg-white/15 text-white' : 'bg-brand-page text-brand-primary'}`}
                >
                  {t('nav.dashboard', 'Dashboard')}
                </Link>
                <Link
                  to={`/${lang}/profile`}
                  className={`inline-flex min-h-[44px] max-w-[160px] items-center gap-2 rounded-lg px-3 text-xs font-semibold ${light ? 'bg-white/15 text-white' : 'bg-brand-purple-soft text-brand-primary'}`}
                >
                  <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{user?.email || t('nav.profile')}</span>
                </Link>
                <button type="button" onClick={handleLogout} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg" aria-label={t('auth.logout')}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
                {logoutError && (
                  <span role="alert" className="text-xs font-medium text-red-600">
                    {logoutError}
                  </span>
                )}
              </div>
            ) : (
              <button type="button" onClick={openLogin} className={`min-h-[44px] px-3 text-sm font-semibold ${light ? 'text-white' : 'text-brand-primary'}`}>
                {t('auth.login')}
              </button>
            )}
            <Link
              to={`/${lang}/courses`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-button bg-brand-gradient px-4 text-sm font-bold text-white shadow-sm"
            >
              {t('hero.explore')}
              <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => switchLanguage(lang === 'en' ? 'ar' : 'en')}
              className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold ${chip}`}
              aria-label={lang === 'en' ? 'Switch language to العربية' : 'التبديل إلى اللغة الإنجليزية'}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={openDrawer}
              className={`relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border ${chip}`}
              aria-label={t('cart.title')}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {totalItems > 0 && (
                <span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-black text-white">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${light ? 'bg-white/15 text-white' : 'bg-brand-purple-soft text-brand-primary'}`}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? (lang === 'ar' ? 'إغلاق القائمة' : 'Close menu') : t('nav.menu', 'Menu')}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
        <MobileMenu lang={lang} open={menuOpen} onClose={() => setMenuOpen(false)} />
      </header>
      <VerificationBanner />
      <LoginModal />
      <RegisterModal />
      <ForgotPasswordModal />
      <CartDrawer />
    </>
  );
};
