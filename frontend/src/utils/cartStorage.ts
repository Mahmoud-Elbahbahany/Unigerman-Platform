import { CartItem } from '../types/cart';

/**
 * Local storage key identifying the serialized cart payload per contracts/cart-storage-schema.json
 */
export const CART_STORAGE_KEY = 'unigerman_cart_v1';

/**
 * In-memory fallback store used if localStorage is unavailable, disabled, or throws QuotaExceededError
 */
let inMemoryCartFallback: CartItem[] = [];

/**
 * Validates an array of unknown items against CartItem schema requirements citing data-model.md §1.1 & §2.3.
 */
export function validateCartPayload(items: unknown): items is CartItem[] {
  if (!Array.isArray(items)) {
    return false;
  }

  for (const item of items) {
    if (!item || typeof item !== 'object') {
      return false;
    }

    const { productId, slug, titleEn, titleAr, unitPriceEgp, quantity } = item as Record<string, unknown>;

    // productId must be non-empty string UUID
    if (typeof productId !== 'string' || productId.trim().length === 0) {
      return false;
    }

    // slug, titleEn, titleAr must be non-empty strings
    if (typeof slug !== 'string' || slug.trim().length === 0) {
      return false;
    }
    if (typeof titleEn !== 'string' || titleEn.trim().length === 0) {
      return false;
    }
    if (typeof titleAr !== 'string' || titleAr.trim().length === 0) {
      return false;
    }

    // unitPriceEgp must be exact decimal string format /^\d+(\.\d{2})$/
    if (typeof unitPriceEgp !== 'string' || !/^\d+(\.\d{2})$/.test(unitPriceEgp.trim())) {
      return false;
    }

    // quantity must be integer between 1 and 10
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return false;
    }
  }

  return true;
}

/**
 * Loads and validates stored cart items from localStorage with automatic corrupted payload recovery.
 * Guarantees 100% clean [] baseline on fresh sessions or errors (BRL-002 & SC-006 & SC-007).
 */
export function loadStoredCart(): CartItem[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [...inMemoryCartFallback];
    }

    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !validateCartPayload(parsed.items)) {
      console.warn('[CartStorage] Failed to parse cart from storage, resetting safely to [] (Schema Mismatch)');
      clearStoredCart();
      return [];
    }

    inMemoryCartFallback = [...parsed.items];
    return parsed.items;
  } catch (err) {
    console.warn('[CartStorage] Failed to parse cart from storage, resetting safely to []', err);
    try {
      clearStoredCart();
    } catch {
      // Ignore secondary clear errors
    }
    return [...inMemoryCartFallback];
  }
}

/**
 * Persists cart items to localStorage with schema version 1 and current timestamp.
 * Handles storage exceptions (e.g. QuotaExceededError or private browsing) gracefully.
 */
export function saveStoredCart(items: CartItem[]): void {
  inMemoryCartFallback = [...items];

  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    const payload = {
      version: 1,
      items,
      updatedAt: Date.now(),
    };

    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('[CartStorage] Failed to save cart to localStorage, using in-memory fallback', err);
  }
}

/**
 * Clears the stored cart entry from localStorage.
 */
export function clearStoredCart(): void {
  inMemoryCartFallback = [];

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem(CART_STORAGE_KEY);
    }
  } catch (err) {
    console.warn('[CartStorage] Failed to clear localStorage', err);
  }
}
