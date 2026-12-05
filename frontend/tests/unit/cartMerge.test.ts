import { describe, expect, it } from 'vitest';
import { mergeGuestAndAccountCart } from '../../src/utils/cartMerge';

describe('mergeGuestAndAccountCart', () => {
  it('merges shared courses using max(guest_qty, account_qty) clamped to cap', () => {
    const guest = [
      { productId: 'a', quantity: 5, maxQuantity: 4 },
      { productId: 'b', quantity: 2, maxQuantity: 10 },
    ];
    const account = [
      { productId: 'a', quantity: 2, maxQuantity: 4 },
      { productId: 'c', quantity: 1, maxQuantity: 10 },
    ];

    const { merged, droppedProductIds } = mergeGuestAndAccountCart(guest, account);
    expect(droppedProductIds).toEqual([]);
    expect(merged).toEqual([
      { productId: 'a', quantity: 4, maxQuantity: 4 },
      { productId: 'c', quantity: 1, maxQuantity: 10 },
      { productId: 'b', quantity: 2, maxQuantity: 10 },
    ]);
  });

  it('drops unavailable or deleted courses when availableProductIds is provided', () => {
    const guest = [
      { productId: 'active', quantity: 2 },
      { productId: 'deleted', quantity: 1 },
    ];
    const { merged, droppedProductIds } = mergeGuestAndAccountCart(
      guest,
      [],
      new Set(['active'])
    );
    expect(merged).toEqual([{ productId: 'active', quantity: 2 }]);
    expect(droppedProductIds).toEqual(['deleted']);
  });
});
