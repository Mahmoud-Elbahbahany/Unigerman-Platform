import { describe, it, expect, beforeEach } from 'vitest';
import { screen, fireEvent, act } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { QuantityStepper } from '../../src/components/cart/QuantityStepper';
import { cartStore } from '../../src/store/cartStore';

describe('QuantityStepper Component (US2: FR-005, FR-006, SC-005)', () => {
  const sampleProduct = {
    id: 'prod-step-1',
    slug: 'studienkolleg-t-kurs',
    titleEn: 'Studienkolleg T-Kurs',
    titleAr: 'شتودينكوليج مسار T',
    priceEgp: '1500.00',
  };

  beforeEach(() => {
    localStorage.clear();
    cartStore.clearCart();
  });

  it('renders "Enroll Now" button when item is not in cart', () => {
    renderWithProviders(<QuantityStepper product={sampleProduct} />, { initialEntries: ['/en'] });

    const enrollButton = screen.getByRole('button', { name: /enroll now/i });
    expect(enrollButton).toBeInTheDocument();
    expect(enrollButton.className).toContain('min-h-[44px]');
  });

  it('transitions to - [1] + stepper upon clicking Enroll Now', () => {
    renderWithProviders(<QuantityStepper product={sampleProduct} />, { initialEntries: ['/en'] });

    const enrollButton = screen.getByRole('button', { name: /enroll now/i });
    fireEvent.click(enrollButton);

    expect(screen.queryByRole('button', { name: /enroll now/i })).not.toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();

    const incButton = screen.getByRole('button', { name: /increase quantity/i });
    const decButton = screen.getByRole('button', { name: /decrease quantity/i });

    expect(incButton).toBeInTheDocument();
    expect(decButton).toBeInTheDocument();
    expect(incButton.className).toContain('min-h-[44px]');
    expect(decButton.className).toContain('min-h-[44px]');
  });

  it('increments quantity when clicking plus up to max 10', () => {
    renderWithProviders(<QuantityStepper product={sampleProduct} />, { initialEntries: ['/en'] });

    fireEvent.click(screen.getByRole('button', { name: /enroll now/i }));
    const incButton = screen.getByRole('button', { name: /increase quantity/i });

    fireEvent.click(incButton);
    expect(screen.getByText('2')).toBeInTheDocument();

    // Set to 10
    act(() => {
      cartStore.updateQuantity(sampleProduct.id, 10);
    });
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(incButton).toBeDisabled();
  });

  it('reverts to "Enroll Now" and triggers undo buffer when clicking minus at quantity 1', () => {
    renderWithProviders(<QuantityStepper product={sampleProduct} />, { initialEntries: ['/en'] });

    fireEvent.click(screen.getByRole('button', { name: /enroll now/i }));
    expect(screen.getByText('1')).toBeInTheDocument();

    const decButton = screen.getByRole('button', { name: /decrease quantity/i });
    fireEvent.click(decButton);

    // Should revert back to Enroll Now
    expect(screen.getByRole('button', { name: /enroll now/i })).toBeInTheDocument();
    expect(cartStore.getSnapshot().undoItem).not.toBeNull();
  });
});
