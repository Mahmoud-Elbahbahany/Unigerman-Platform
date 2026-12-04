import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { ScrollToTop } from '../components/layout/ScrollToTop';
import { useLanguage } from '../hooks/useLanguage';
import { HomePage } from '../pages/HomePage';

const CatalogPage = lazy(() => import('../pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const ProductDetailPage = lazy(() =>
  import('../pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CheckoutPage = lazy(() => import('../pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrderStatusPage = lazy(() =>
  import('../pages/OrderStatusPage').then((m) => ({ default: m.OrderStatusPage }))
);
const ProfilePage = lazy(() => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const ResetPasswordPage = lazy(() =>
  import('../pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = lazy(() =>
  import('../pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);
const ConfirmEmailChangePage = lazy(() =>
  import('../pages/ConfirmEmailChangePage').then((m) => ({ default: m.ConfirmEmailChangePage }))
);
const NotFoundPage = lazy(() => import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const PartnershipsPage = lazy(() =>
  import('../pages/PartnershipsPage').then((m) => ({ default: m.PartnershipsPage }))
);
const ServicesPage = lazy(() => import('../pages/ServicesPage').then((m) => ({ default: m.ServicesPage })));
const ContactPage = lazy(() =>
  import('../pages/contact/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const AboutPage = lazy(() => import('../pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const LoginPage = lazy(() => import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() =>
  import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const RefundPage = lazy(() => import('../pages/legal/RefundPage').then((m) => ({ default: m.RefundPage })));
const PrivacyPage = lazy(() => import('../pages/legal/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('../pages/legal/TermsPage').then((m) => ({ default: m.TermsPage })));

const RouteFallback: React.FC = () => (
  <div
    className="flex min-h-[40vh] items-center justify-center p-8"
    role="status"
    aria-live="polite"
    aria-label="Loading page"
  >
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" aria-hidden="true" />
    <span className="sr-only">Loading...</span>
  </div>
);

/**
 * Layout wrapper for language-prefixed routes (/:lang)
 */
const LanguageLayout: React.FC = () => {
  const { lang } = useParams<{ lang?: string }>();
  // Call hooks unconditionally before any early return (CRIT-13)
  useLanguage();
  const { pathname } = useLocation();

  if (lang !== 'en' && lang !== 'ar') {
    return <Navigate to="/en" replace />;
  }

  const onHome = pathname === `/${lang}` || pathname === `/${lang}/`;

  return (
    <div className="flex flex-col min-h-screen bg-brand-page text-brand-text font-sans">
      <ScrollToTop />
      <Header />
      <main className={`flex-1 w-full ${onHome ? '' : 'pt-24'}`}>
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
};

const LegacyProductRedirect: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/en/products/${slug || ''}`} replace />;
};

const RedirectWithSearch: React.FC<{ to: string }> = ({ to }) => {
  const [searchParams] = useSearchParams();
  const search = searchParams.toString();
  return <Navigate to={`${to}${search ? `?${search}` : ''}`} replace />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/en" replace />} />

      {/* Transactional email landing redirects preserving ?token=... */}
      <Route path="/verify-email" element={<RedirectWithSearch to="/en/verify-email" />} />
      <Route path="/reset-password" element={<RedirectWithSearch to="/en/reset-password" />} />
      <Route
        path="/confirm-email-change"
        element={<RedirectWithSearch to="/en/confirm-email-change" />}
      />

      {/* Legacy deep-link redirect without language prefix */}
      <Route path="/products/:slug" element={<LegacyProductRedirect />} />

      {/* Language-prefixed subtree */}
      <Route path="/:lang" element={<LanguageLayout />}>
        <Route index element={<HomePage />} />
        <Route path="courses" element={<CatalogPage />} />
        <Route path="courses/:slug" element={<ProductDetailPage />} />
        <Route path="catalog" element={<Navigate to="../courses" replace />} />
        <Route path="products" element={<CatalogPage />} />
        <Route path="products/:slug" element={<ProductDetailPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="create-order" element={<CheckoutPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="orders/:orderNumber" element={<OrderStatusPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="confirm-email-change" element={<ConfirmEmailChangePage />} />
        <Route path="partnerships" element={<PartnershipsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="refund-policy" element={<RefundPage />} />
        <Route path="privacy-policy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="not-found" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="not-found" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/en/not-found" replace />} />
    </Routes>
  );
};
