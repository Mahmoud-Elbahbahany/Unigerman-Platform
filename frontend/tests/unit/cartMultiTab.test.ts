import { describe, it, expect, beforeEach } from 'vitest';
import { cartStore } from '../../src/store/cartStore';
import { CART_STORAGE_KEY } from '../../src/utils/cartStorage';
import { CartItem } from '../../src/types/cart';

describe('Cart Store Multi-Tab Synchronization (FR-003, SC-003 & ACT-M04)', () => {
  const item1: CartItem = {
    productId: 'prod-tab-1',
    slug: 'studienkolleg-t-kurs',
    titleEn: 'Course 1',
    titleAr: 'دورة 1',
    unitPriceEgp: '1500.00',
    quantity: 1,
  };

  const item2: CartItem = {
    productId: 'prod-tab-2',
    slug: 'german-b2',
    titleEn: 'Course 2',
    titleAr: 'دورة 2',
    unitPriceEgp: '2000.00',
    quantity: 2,
  };

  beforeEach(() => {
    localStorage.clear();
    cartStore.clearCart();
  });

  it('updates in-memory state when a storage event is received from another tab (FR-003 & SC-003)', () => {
    expect(cartStore.getSnapshot().items).toHaveLength(0);

    // Simulate another tab writing to localStorage
    const newItems = [item1, item2];
    const payload = JSON.stringify({
      version: 1,
      items: newItems,
      updatedAt: Date.now(),
    });
    localStorage.setItem(CART_STORAGE_KEY, payload);

    // Dispatch DOM storage event
    const storageEvent = new StorageEvent('storage', {
      key: CART_STORAGE_KEY,
      newValue: payload,
    });
    window.dispatchEvent(storageEvent);

    // Verify Tab A synchronizes within < 50ms (synchronous in JS event loop)
    expect(cartStore.getSnapshot().items).toEqual(newItems);
    expect(cartStore.getItemQuantity('prod-tab-1')).toBe(1);
    expect(cartStore.getItemQuantity('prod-tab-2')).toBe(2);
  });

  it('reconciles undo safely without overwriting concurrent additions from other tabs (ACT-M04)', () => {
    // Tab A has item1
    cartStore.addItem({
      id: item1.productId,
      slug: item1.slug,
      titleEn: item1.titleEn,
      titleAr: item1.titleAr,
      priceEgp: item1.unitPriceEgp,
    });

    // Tab A removes item1 (buffered in undo)
    cartStore.removeItem(item1.productId);
    expect(cartStore.getSnapshot().items).toHaveLength(0);
    expect(cartStore.getSnapshot().undoItem).not.toBeNull();

    // Concurrently, Tab B adds item2 directly in localStorage
    const tabBItems = [item2];
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ version: 1, items: tabBItems, updatedAt: Date.now() })
    );

    // Tab A clicks "Undo"
    cartStore.undoRemove();

    // Verify reconciled items contains BOTH item1 (restored) AND item2 (added by Tab B)
    const reconciled = cartStore.getSnapshot().items;
    expect(reconciled).toHaveLength(2);
    expect(reconciled.some((i) => i.productId === item1.productId)).toBe(true);
    expect(reconciled.some((i) => i.productId === item2.productId)).toBe(true);
  });
});
