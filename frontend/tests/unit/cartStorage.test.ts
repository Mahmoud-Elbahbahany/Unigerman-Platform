import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  loadStoredCart,
  saveStoredCart,
  clearStoredCart,
  validateCartPayload,
  CART_STORAGE_KEY,
} from '../../src/utils/cartStorage';
import { CartItem } from '../../src/types/cart';

describe('Cart Storage Helper & Validation (BRL-002, SC-006 & SC-007)', () => {
  const sampleItems: CartItem[] = [
    {
      productId: 'b4a8e2d1-9f3a-4c8e-a2b1-123456789abc',
      slug: 'studienkolleg-t-kurs-prep',
      titleEn: 'Studienkolleg T-Kurs Preparation',
      titleAr: 'دورة تحضير شتودينكوليج مسار T',
      unitPriceEgp: '1500.00',
      quantity: 2,
      imageUrl: '/images/t-kurs.jpg',
    },
  ];

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe('loadStoredCart', () => {
    it('returns empty array [] when storage is empty (clean session initialization)', () => {
      expect(loadStoredCart()).toEqual([]);
    });

    it('loads valid items correctly from localStorage', () => {
      saveStoredCart(sampleItems);
      const loaded = loadStoredCart();
      expect(loaded).toEqual(sampleItems);
    });

    it('recovers safely to [] when storage contains malformed JSON without crashing', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      localStorage.setItem(CART_STORAGE_KEY, 'CORRUPTED_{{{JSON_BROKEN');

      const loaded = loadStoredCart();
      expect(loaded).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('[CartStorage] Failed to parse cart from storage, resetting safely to []'),
        expect.anything()
      );
    });

    it('recovers safely to [] when storage structure is invalid (missing items array)', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items: 'not an array' }));

      const loaded = loadStoredCart();
      expect(loaded).toEqual([]);
      expect(warnSpy).toHaveBeenCalled();
    });

    it('recovers safely to [] when item has invalid fields (e.g. quantity > 10 or non-numeric price)', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const invalidItems = [
        {
          productId: '123',
          slug: 'test',
          titleEn: 'Test',
          titleAr: 'اختبار',
          unitPriceEgp: 'not-a-price',
          quantity: 99, // Exceeds max 10
        },
      ];
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items: invalidItems, updatedAt: Date.now() }));

      const loaded = loadStoredCart();
      expect(loaded).toEqual([]);
      expect(warnSpy).toHaveBeenCalled();
    });

    it('falls back to in-memory store if localStorage throws SecurityError or is disabled', () => {
      const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('SecurityError: The operation is insecure.');
      });
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const loaded = loadStoredCart();
      expect(loaded).toEqual([]);
      expect(getItemSpy).toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalled();
    });
  });

  describe('saveStoredCart', () => {
    it('serializes items with version 1 and updatedAt timestamp', () => {
      saveStoredCart(sampleItems);
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      expect(raw).not.toBeNull();

      const parsed = JSON.parse(raw!);
      expect(parsed.version).toBe(1);
      expect(parsed.items).toEqual(sampleItems);
      expect(typeof parsed.updatedAt).toBe('number');
    });

    it('handles localStorage quota exceeded without throwing', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError: DOM Exception 22');
      });
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(() => saveStoredCart(sampleItems)).not.toThrow();
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('[CartStorage] Failed to save cart to localStorage'),
        expect.anything()
      );
    });
  });

  describe('clearStoredCart', () => {
    it('removes the cart key from localStorage', () => {
      saveStoredCart(sampleItems);
      expect(localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();

      clearStoredCart();
      expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    });
  });

  describe('validateCartPayload', () => {
    it('returns true for schema-compliant items array', () => {
      expect(validateCartPayload(sampleItems)).toBe(true);
    });

    it('returns false if any item has missing fields or quantity outside 1..10', () => {
      expect(validateCartPayload([{ ...sampleItems[0], quantity: 0 }])).toBe(false);
      expect(validateCartPayload([{ ...sampleItems[0], quantity: 11 }])).toBe(false);
      expect(validateCartPayload([{ ...sampleItems[0], unitPriceEgp: '1500' }])).toBe(false); // missing .00
      expect(validateCartPayload([{ ...sampleItems[0], productId: '' }])).toBe(false);
    });
  });
});
