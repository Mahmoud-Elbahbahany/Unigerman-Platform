import { describe, expect, it } from 'vitest';
import { cartStore } from '../../src/store/cartStore';

describe('cart quantity floor', () => {
  it('does not remove a line when decrement is pressed at quantity 1', () => {
    cartStore.clearCart();
    cartStore.addItem({
      id: '11111111-1111-1111-1111-111111111111',
      slug: 'a1',
      titleEn: 'A1',
      titleAr: 'أ1',
      priceEgp: '10.00',
    });
    cartStore.decrement('11111111-1111-1111-1111-111111111111');
    expect(cartStore.getSnapshot().items).toHaveLength(1);
    expect(cartStore.getItemQuantity('11111111-1111-1111-1111-111111111111')).toBe(1);
  });
});
