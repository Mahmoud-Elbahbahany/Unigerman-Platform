import React from 'react';
import { Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { CatalogPage } from '../pages/CatalogPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Layout wrapper for language-prefixed routes (/:lang)
 */
const LanguageLayout: React.FC = () => {
  const { lang } = useParams<{ lang?: string }>();

  // If lang is not 'en' or 'ar', redirect to English equivalent
  if (lang !== 'en' && lang !== 'ar') {
    return <Navigate to="/en/not-found" replace />;
  }

  // Hook ensures i18n instance and DOM document direction are synchronized
  useLanguage();

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900 font-sans">
      <Header />
      <main className="flex-1 w-full">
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

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Root redirect to default English locale per Clarification */}
      <Route path="/" element={<Navigate to="/en" replace />} />

      {/* Legacy deep-link redirect without language prefix */}
      <Route path="/products/:slug" element={<LegacyProductRedirect />} />

      {/* Language-prefixed subtree */}
      <Route path="/:lang" element={<LanguageLayout />}>
        <Route index element={<CatalogPage />} />
        <Route path="products/:slug" element={<ProductDetailPage />} />
        <Route path="create-order" element={<CheckoutPage />} />
        <Route path="not-found" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="not-found" replace />} />
      </Route>

      {/* Catch-all unknown paths redirect to default not-found */}
      <Route path="*" element={<Navigate to="/en/not-found" replace />} />
    </Routes>
  );
};
