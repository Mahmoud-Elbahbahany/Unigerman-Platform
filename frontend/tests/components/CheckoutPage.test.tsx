import { describe, it, expect, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { CheckoutPage } from '../../src/pages/CheckoutPage';
import { cartStore } from '../../src/store/cartStore';

describe('CheckoutPage Component & Empty Cart Boundary (US1: FR-014, SC-004)', () => {
  const sampleProduct = {
    id: 'prod-chk-1',
    slug: 'studienkolleg-t-kurs',
    titleEn: 'Studienkolleg T-Kurs',
    titleAr: 'شتودينكوليج مسار T',
    priceEgp: '1500.00',
  };

  beforeEach(() => {
    localStorage.clear();
    cartStore.clearCart();
  });

  it('renders localized empty cart state when cart is empty', () => {
    renderWithProviders(<CheckoutPage />, { initialEntries: ['/en/create-order'] });

    expect(screen.getByRole('heading', { level: 2, name: /your cart is empty/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/applicant information/i)).not.toBeInTheDocument();
  });

  it('renders order summary and customer details form when cart has items', () => {
    cartStore.addItem(sampleProduct);

    renderWithProviders(<CheckoutPage />, { initialEntries: ['/en/create-order'] });

    expect(screen.getByText(/applicant information/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByText('Studienkolleg T-Kurs')).toBeInTheDocument();
  });

  it('preserves typed form inputs when line items are updated or removed (SC-004)', () => {
    cartStore.addItem(sampleProduct);
    cartStore.addItem({
      id: 'prod-chk-2',
      slug: 'german-a1',
      titleEn: 'German A1 Intensive',
      titleAr: 'ألماني A1 مكثف',
      priceEgp: '2000.00',
    });

    renderWithProviders(<CheckoutPage />, { initialEntries: ['/en/create-order'] });

    const nameInput = screen.getByLabelText(/full name/i) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Karim El-Sayed' } });
    expect(nameInput.value).toBe('Karim El-Sayed');

    // Remove one item via trash icon
    const removeButtons = screen.getAllByLabelText(/remove item/i);
    expect(removeButtons).toHaveLength(2);
    fireEvent.click(removeButtons[0]);

    // Form input value must still be preserved without reset
    expect(nameInput.value).toBe('Karim El-Sayed');
  });
});
