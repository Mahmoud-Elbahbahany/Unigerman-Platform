import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { CheckoutSummary } from '../../src/components/cart/CheckoutSummary';
import { ToastContainer } from '../../src/components/cart/ToastContainer';
import { cartStore } from '../../src/store/cartStore';

describe('CheckoutSummary Component (US3: FR-008, FR-011, FR-012, SC-004, SC-005)', () => {
  const itemA = {
    id: 'prod-chk-a',
    slug: 'studienkolleg-t-kurs',
    titleEn: 'Studienkolleg T-Kurs Prep',
    titleAr: 'دورة تحضير شتودينكوليج مسار T',
    priceEgp: '1500.00',
  };

  const itemB = {
    id: 'prod-chk-b',
    slug: 'visa-consultation',
    titleEn: 'Visa File Review',
    titleAr: 'مراجعة ملف التأشيرة',
    priceEgp: '450.00',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    cartStore.clearCart();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders order summary with all added line items and exact decimal subtotal', () => {
    cartStore.addItem(itemA);
    cartStore.addItem(itemB);

    renderWithProviders(<CheckoutSummary />, { initialEntries: ['/en'] });

    expect(screen.getByText('Studienkolleg T-Kurs Prep')).toBeInTheDocument();
    expect(screen.getByText('Visa File Review')).toBeInTheDocument();

    // 1500.00 + 450.00 = 1,950.00 EGP
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent('1,950.00 EGP');
    expect(screen.getByTestId('cart-total')).toHaveTextContent('1,950.00 EGP');
  });

  it('updates quantity and recalculates subtotal in real time via inline steppers', () => {
    cartStore.addItem(itemA); // 1500.00 x 1

    renderWithProviders(<CheckoutSummary />, { initialEntries: ['/en'] });

    const plusButton = screen.getByRole('button', { name: /increase quantity/i });
    fireEvent.click(plusButton); // 1500.00 x 2 = 3000.00

    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent('3,000.00 EGP');
  });

  it('removes line item on trash click and shows 5-second Undo toast banner', () => {
    cartStore.addItem(itemA);
    cartStore.addItem(itemB);

    renderWithProviders(
      <>
        <CheckoutSummary />
        <ToastContainer />
      </>,
      { initialEntries: ['/en'] }
    );

    const removeButtons = screen.getAllByRole('button', { name: /remove item/i });
    expect(removeButtons).toHaveLength(2);

    // Remove item A
    fireEvent.click(removeButtons[0]);

    // Item A should be removed from summary
    expect(screen.queryByText('Studienkolleg T-Kurs Prep')).not.toBeInTheDocument();
    expect(screen.getByText('Visa File Review')).toBeInTheDocument();
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent('450.00 EGP');

    // Undo toast must be visible
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /undo/i })).toBeInTheDocument();

    // Click Undo
    fireEvent.click(screen.getByRole('button', { name: /undo/i }));

    // Item A restored
    expect(screen.getByText('Studienkolleg T-Kurs Prep')).toBeInTheDocument();
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent('1,950.00 EGP');
  });

  it('ensures removal buttons meet min-44px touch target bounds', () => {
    cartStore.addItem(itemA);

    renderWithProviders(<CheckoutSummary />, { initialEntries: ['/en'] });

    const removeButton = screen.getByRole('button', { name: /remove item/i });
    expect(removeButton.className).toContain('min-h-[44px]');
    expect(removeButton.className).toContain('min-w-[44px]');
  });
});
