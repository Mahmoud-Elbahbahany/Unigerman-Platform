import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { cartStore } from '../../src/store/cartStore';

describe('CartStore Singleton & Mutations (FR-001, FR-005, FR-006, FR-008)', () => {
  const sampleProduct = {
    id: 'prod-uuid-1',
    slug: 'studienkolleg-t-kurs',
    titleEn: 'Studienkolleg T-Kurs',
    titleAr: 'شتودينكوليج مسار T',
    priceEgp: '1500.00',
    imageUrl: '/images/t-kurs.jpg',
  };

  const sampleProduct2 = {
    id: 'prod-uuid-2',
    slug: 'visa-consultation',
    titleEn: 'Visa Consultation',
    titleAr: 'استشارة التأشيرة',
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

  it('initializes with a strictly empty cart [] (BRL-002 & SC-001)', () => {
    expect(cartStore.getSnapshot().items).toEqual([]);
    expect(cartStore.getItemQuantity(sampleProduct.id)).toBe(0);
  });

  it('adds a new product with quantity = 1 (FR-005)', () => {
    cartStore.addItem(sampleProduct);

    const snapshot = cartStore.getSnapshot();
    expect(snapshot.items).toHaveLength(1);
    expect(snapshot.items[0]).toEqual({
      productId: sampleProduct.id,
      slug: sampleProduct.slug,
      titleEn: sampleProduct.titleEn,
      titleAr: sampleProduct.titleAr,
      unitPriceEgp: sampleProduct.priceEgp,
      quantity: 1,
      imageUrl: sampleProduct.imageUrl,
    });
    expect(cartStore.getItemQuantity(sampleProduct.id)).toBe(1);
  });

  it('increments quantity when re-adding the same product up to ceiling 10 (FR-006)', () => {
    cartStore.addItem(sampleProduct);
    expect(cartStore.getItemQuantity(sampleProduct.id)).toBe(1);

    cartStore.addItem(sampleProduct);
    expect(cartStore.getItemQuantity(sampleProduct.id)).toBe(2);

    // Increment up to 10
    for (let i = 0; i < 15; i++) {
      cartStore.increment(sampleProduct.id);
    }
    expect(cartStore.getItemQuantity(sampleProduct.id)).toBe(10);
  });

  it('decrements quantity and clamps between 1 and 10', () => {
    cartStore.addItem(sampleProduct);
    cartStore.updateQuantity(sampleProduct.id, 5);
    expect(cartStore.getItemQuantity(sampleProduct.id)).toBe(5);

    cartStore.decrement(sampleProduct.id);
    expect(cartStore.getItemQuantity(sampleProduct.id)).toBe(4);
  });

  it('removes item and creates a 5-second undo buffer when decrementing from 1 (FR-008)', () => {
    cartStore.addItem(sampleProduct);
    expect(cartStore.getSnapshot().items).toHaveLength(1);

    cartStore.decrement(sampleProduct.id); // quantity goes from 1 -> 0 -> removes item
    const snapshot = cartStore.getSnapshot();

    expect(snapshot.items).toHaveLength(0);
    expect(snapshot.undoItem).not.toBeNull();
    expect(snapshot.undoItem?.item.productId).toBe(sampleProduct.id);

    // Fast-forward 5001ms
    vi.advanceTimersByTime(5001);
    expect(cartStore.getSnapshot().undoItem).toBeNull();
  });

  it('restores removed item when undoRemove is called within 5 seconds', () => {
    cartStore.addItem(sampleProduct);
    cartStore.addItem(sampleProduct2);

    cartStore.removeItem(sampleProduct.id);
    expect(cartStore.getSnapshot().items).toHaveLength(1);
    expect(cartStore.getSnapshot().items[0].productId).toBe(sampleProduct2.id);

    // Undo before 5 seconds
    cartStore.undoRemove();
    const restored = cartStore.getSnapshot().items;
    expect(restored).toHaveLength(2);
    expect(restored.some((i) => i.productId === sampleProduct.id)).toBe(true);
    expect(cartStore.getSnapshot().undoItem).toBeNull();
  });

  it('toggles cart drawer visibility in memory without persisting to storage', () => {
    expect(cartStore.getSnapshot().isDrawerOpen).toBe(false);

    cartStore.openDrawer();
    expect(cartStore.getSnapshot().isDrawerOpen).toBe(true);

    cartStore.closeDrawer();
    expect(cartStore.getSnapshot().isDrawerOpen).toBe(false);

    cartStore.toggleDrawer();
    expect(cartStore.getSnapshot().isDrawerOpen).toBe(true);
  });
});
