import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { EmptyCartView } from '../../src/components/cart/EmptyCartView';
import { cartStore } from '../../src/store/cartStore';
import i18n from '../../src/i18n';

describe('EmptyCartView Component & Clean Session Handling (US1: BRL-002, SC-001)', () => {
  beforeEach(() => {
    localStorage.clear();
    cartStore.clearCart();
  });

  const renderEmptyCart = (lang = 'en') => {
    i18n.changeLanguage(lang);
    return render(
      <MemoryRouter initialEntries={[`/${lang}/cart`]}>
        <Routes>
          <Route path="/:lang/cart" element={<EmptyCartView />} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('renders localized empty cart illustration, message, and Browse Services CTA', () => {
    renderEmptyCart('en');

    expect(screen.getByRole('heading', { level: 2, name: /your cart is empty/i })).toBeInTheDocument();
    expect(screen.getByText(/you haven't selected any educational services yet/i)).toBeInTheDocument();

    const browseLink = screen.getByRole('link', { name: /browse services/i });
    expect(browseLink).toBeInTheDocument();
    expect(browseLink).toHaveAttribute('href', '/en/courses');
  });

  it('renders in Arabic with correct RTL link and strings', () => {
    renderEmptyCart('ar');

    expect(screen.getByRole('heading', { level: 2, name: /سلة الخدمات فارغة/i })).toBeInTheDocument();
    expect(screen.getByText(/لم تقم باختيار أي خدمات تعليمية بعد/i)).toBeInTheDocument();

    const browseLink = screen.getByRole('link', { name: /تصفح الخدمات/i });
    expect(browseLink).toBeInTheDocument();
    expect(browseLink).toHaveAttribute('href', '/ar/courses');
  });

  it('provides a touch target meeting min-44px bounds for the CTA button', () => {
    renderEmptyCart('en');

    const cta = screen.getByRole('link', { name: /browse services/i });
    expect(cta.className).toContain('min-h-[44px]');
  });
});
