import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { CartBadge } from '../../src/components/cart/CartBadge';
import { CartDrawer } from '../../src/components/cart/CartDrawer';
import { cartStore } from '../../src/store/cartStore';

describe('CartBadge and CartDrawer Components (US4: FR-009, FR-016, SC-002)', () => {
  const itemA = {
    id: 'prod-cart-1',
    slug: 'studienkolleg-t-kurs',
    titleEn: 'Studienkolleg T-Kurs Prep',
    titleAr: 'دورة تحضير شتودينكوليج مسار T',
    priceEgp: '1500.00',
  };

  const itemB = {
    id: 'prod-cart-2',
    slug: 'visa-consultation',
    titleEn: 'Visa File Review',
    titleAr: 'مراجعة ملف التأشيرة',
    priceEgp: '450.00',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    cartStore.clearCart();
    cartStore.closeDrawer();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('CartBadge displays zero counter or no badge when cart is empty', () => {
    renderWithProviders(<CartBadge />, { initialEntries: ['/en'] });

    const badgeButton = screen.getByRole('button', { name: /shopping cart/i });
    expect(badgeButton).toBeInTheDocument();
    // Badge counter bubble should not be rendered or should indicate 0
    expect(screen.queryByTestId('cart-badge-count')).not.toBeInTheDocument();
  });

  it('CartBadge animates and displays total quantity when items are in cart', () => {
    cartStore.addItem(itemA);
    cartStore.increment(itemA.id); // quantity 2

    renderWithProviders(<CartBadge />, { initialEntries: ['/en'] });

    const badgeCount = screen.getByTestId('cart-badge-count');
    expect(badgeCount).toBeInTheDocument();
    expect(badgeCount).toHaveTextContent('2');
  });

  it('clicking CartBadge toggles open the CartDrawer', () => {
    renderWithProviders(
      <>
        <CartBadge />
        <CartDrawer />
      </>,
      { initialEntries: ['/en'] }
    );

    const badgeButton = screen.getByRole('button', { name: /shopping cart/i });
    fireEvent.click(badgeButton);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('closes CartDrawer when Escape key is pressed', () => {
    cartStore.openDrawer();

    renderWithProviders(<CartDrawer />, { initialEntries: ['/en'] });

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes CartDrawer when clicking backdrop overlay', () => {
    cartStore.openDrawer();

    renderWithProviders(<CartDrawer />, { initialEntries: ['/en'] });

    const backdrop = screen.getByTestId('cart-drawer-backdrop');
    fireEvent.click(backdrop);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders EmptyCartView when opening drawer with no items', () => {
    cartStore.openDrawer();

    renderWithProviders(<CartDrawer />, { initialEntries: ['/en'] });

    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse services/i })).toBeInTheDocument();
  });

  it('renders itemized list, line totals, subtotal, and checkout CTA when items exist', () => {
    cartStore.addItem(itemA);
    cartStore.addItem(itemB);
    cartStore.openDrawer();

    renderWithProviders(<CartDrawer />, { initialEntries: ['/en'] });

    expect(screen.getByText('Studienkolleg T-Kurs Prep')).toBeInTheDocument();
    expect(screen.getByText('Visa File Review')).toBeInTheDocument();

    // Check subtotal
    expect(screen.getByTestId('drawer-subtotal')).toHaveTextContent('1,950.00 EGP');

    // Checkout button links to /en/create-order
    const checkoutBtn = screen.getByRole('link', { name: /proceed to checkout/i });
    expect(checkoutBtn).toHaveAttribute('href', '/en/create-order');
  });

  it('allows quantity increment, decrement, and item removal inside drawer', () => {
    cartStore.addItem(itemA);
    cartStore.openDrawer();

    renderWithProviders(<CartDrawer />, { initialEntries: ['/en'] });

    const increaseBtn = screen.getByRole('button', { name: /increase quantity/i });
    fireEvent.click(increaseBtn);

    expect(screen.getByTestId('drawer-subtotal')).toHaveTextContent('3,000.00 EGP');

    const removeBtn = screen.getByRole('button', { name: /remove item/i });
    fireEvent.click(removeBtn);

    // Empty state should now show
    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
  });

  it('enforces min-44px touch targets on all drawer buttons', () => {
    cartStore.addItem(itemA);
    cartStore.openDrawer();

    renderWithProviders(<CartDrawer />, { initialEntries: ['/en'] });

    const closeBtn = screen.getByRole('button', { name: /close cart/i });
    const removeBtn = screen.getByRole('button', { name: /remove item/i });
    const checkoutLink = screen.getByRole('link', { name: /proceed to checkout/i });

    expect(closeBtn.className).toMatch(/min-h-\[44px\]/);
    expect(closeBtn.className).toMatch(/min-w-\[44px\]/);
    expect(removeBtn.className).toMatch(/min-h-\[44px\]/);
    expect(removeBtn.className).toMatch(/min-w-\[44px\]/);
    expect(checkoutLink.className).toMatch(/min-h-\[44px\]/);
  });

  it('renders drawer with RTL slide direction in Arabic mode', () => {
    cartStore.addItem(itemA);
    cartStore.openDrawer();

    renderWithProviders(<CartDrawer />, { initialEntries: ['/ar'] });

    const drawerPanel = screen.getByTestId('cart-drawer-panel');
    // In RTL, drawer should be anchored to the left or use start-0
    expect(drawerPanel.className).toMatch(/left-0|start-0|ltr:right-0 rtl:left-0/);
  });
});
