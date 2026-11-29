import React from 'react';
import { Routes, Route, Navigate, Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { CatalogPage } from '../pages/CatalogPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ProfilePage } from '../pages/ProfilePage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PartnershipsPage } from '../pages/PartnershipsPage';
import { ServicesPage } from '../pages/ServicesPage';
import { ContactPage } from '../pages/contact/ContactPage';
import { HomePage } from '../pages/HomePage';
import { AboutPage } from '../pages/AboutPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ScrollToTop } from '../components/layout/ScrollToTop';
import { RefundPage } from '../pages/legal/RefundPage';
import { PrivacyPage } from '../pages/legal/PrivacyPage';
import { TermsPage } from '../pages/legal/TermsPage';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Layout wrapper for language-prefixed routes (/:lang)
 */
const LanguageLayout: React.FC = () => {
  const { lang } = useParams<{ lang?: string }>();

  // If lang is not 'en' or 'ar', redirect to English equivalent
  if (lang !== 'en' && lang !== 'ar') {
    return <Navigate to="/en" replace />;
  }

  // Hook ensures i18n instance and DOM document direction are synchronized
  useLanguage();
  const { pathname } = useLocation();
  const onHome = pathname === `/${lang}` || pathname === `/${lang}/`;

  return (
    <div className="flex flex-col min-h-screen bg-brand-page text-brand-text font-sans">
      <ScrollToTop />
      <Header />
      <main className={`flex-1 w-full ${onHome ? '' : 'pt-24'}`}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

/**
 * Helper component for legacy /products/:slug redirect
 */
const LegacyProductRedirect: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/en/products/${slug || ''}`} replace />;
};

/**
 * Helper component to redirect un-prefixed email links while preserving query params
 */
const RedirectWithSearch: React.FC<{ to: string }> = ({ to }) => {
  const [searchParams] = useSearchParams();
  const search = searchParams.toString();
  return <Navigate to={`${to}${search ? `?${search}` : ''}`} replace />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Root redirect to default English locale per Clarification */}
      <Route path="/" element={<Navigate to="/en" replace />} />

      {/* Transactional email landing redirects preserving ?token=... */}
      <Route path="/verify-email" element={<RedirectWithSearch to="/en/verify-email" />} />
      <Route path="/reset-password" element={<RedirectWithSearch to="/en/reset-password" />} />

      {/* Legacy deep-link redirect without language prefix */}
      <Route path="/products/:slug" element={<LegacyProductRedirect />} />

      {/* Language-prefixed subtree */}
      <Route path="/:lang" element={<LanguageLayout />}>
        <Route index element={<HomePage />} />
        <Route path="courses" element={<CatalogPage />} />
        <Route path="courses/:slug" element={<ProductDetailPage />} />
        <Route path="products" element={<CatalogPage />} />
        <Route path="products/:slug" element={<ProductDetailPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="create-order" element={<CheckoutPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="partnerships" element={<PartnershipsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="refund-policy" element={<RefundPage />} />
        <Route path="privacy-policy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="not-found" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="not-found" replace />} />
      </Route>

      {/* Catch-all unknown paths redirect to default not-found */}
      <Route path="*" element={<Navigate to="/en/not-found" replace />} />
    </Routes>
  );
};
