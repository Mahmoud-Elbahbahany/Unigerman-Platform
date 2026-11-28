import { describe, it, expect, beforeEach } from 'vitest';
import { screen, act } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { CheckoutPage } from '../../src/pages/CheckoutPage';
import { cartStore } from '../../src/store/cartStore';

describe('Real-Time Dynamic Cart Synchronization & Order Review (US5)', () => {
  const productA = {
    id: 'sync-prod-1',
    slug: 'studienkolleg-t-kurs',
    titleEn: 'Studienkolleg T-Kurs',
    titleAr: 'شتودينكوليج مسار T',
    priceEgp: '1500.00',
  };

  const productB = {
    id: 'sync-prod-2',
    slug: 'german-visa-prep',
    titleEn: 'German Visa Preparation',
    titleAr: 'تحضير التأشيرة الألمانية',
    priceEgp: '2000.00',
  };

  beforeEach(() => {
    localStorage.clear();
    cartStore.clearCart();
  });

  it('dynamically updates line items and subtotal when item quantities change', () => {
    cartStore.addItem(productA);
    cartStore.addItem(productB);

    renderWithProviders(<CheckoutPage />, { initialEntries: ['/en/create-order'] });

    // Initial total is 3,500.00 EGP
    expect(screen.getByTestId('cart-total')).toHaveTextContent('3,500.00 EGP');

    // Increment Product A quantity
    act(() => {
      cartStore.increment(productA.id);
    });

    // New total: 1500 * 2 + 2000 = 5,000.00 EGP
    expect(screen.getByTestId('cart-total')).toHaveTextContent('5,000.00 EGP');
  });

  it('transitions immediately to EmptyCartView when all items are removed', () => {
    cartStore.addItem(productA);

    renderWithProviders(<CheckoutPage />, { initialEntries: ['/en/create-order'] });

    expect(screen.getByText('Studienkolleg T-Kurs')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: /your cart is empty/i })).not.toBeInTheDocument();

    // Remove the only item
    act(() => {
      cartStore.removeItem(productA.id);
    });

    // View must transition to EmptyCartView
    expect(screen.getByRole('heading', { level: 2, name: /your cart is empty/i })).toBeInTheDocument();
  });
});
