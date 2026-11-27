import { SupportedLanguage } from '../types/i18n';
import { CartItem } from '../types/cart';

/**
 * Formats an exact decimal string price in Egyptian Pounds (EGP) citing data-model.md §4.
 * 
 * Constitution Principle I & BRL-003: Strictly forbids JavaScript floating-point arithmetic.
 * Uses string manipulation and regex formatting to ensure 100% precision without IEEE 754 float drift.
 * Uses Western Arabic numerals (0-9) in both English and Arabic views per Clarification Session 2026-11-26.
 *
 * @param priceEgp - The exact decimal string from DRF (e.g. "450.00", "32800.00")
 * @param lang - The active language ('en' | 'ar')
 * @returns Localized formatted string (e.g. "450.00 EGP" or "32,800.00 ج.م")
 */
export function formatEgpPrice(priceEgp: string | undefined | null, lang: SupportedLanguage = 'en'): string {
  if (!priceEgp || typeof priceEgp !== 'string') {
    return lang === 'ar' ? '0.00 ج.م' : '0.00 EGP';
  }

  // Trim whitespace
  const cleanPrice = priceEgp.trim();

  // Validate format against standard decimal pattern
  if (!/^\d+(\.\d{1,2})?$/.test(cleanPrice)) {
    return lang === 'ar' ? `${cleanPrice} ج.م` : `${cleanPrice} EGP`;
  }

  const parts = cleanPrice.split('.');
  const integerPart = parts[0];
  const decimalPart = parts.length > 1 ? parts[1].padEnd(2, '0').slice(0, 2) : '00';

  // Add thousands separators to integer part using regex
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const suffix = lang === 'ar' ? 'ج.م' : 'EGP';

  return `${formattedInteger}.${decimalPart} ${suffix}`;
}

/**
 * Converts a decimal price string (e.g. "1500.00") to integer piasters (150000).
 * Cites: data-model.md §4 (scaled integer arithmetic).
 */
export function egpToPiasters(priceStr: string | undefined | null): number {
  if (!priceStr || typeof priceStr !== 'string') {
    return 0;
  }
  const clean = priceStr.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
    return 0;
  }
  const parts = clean.split('.');
  const pounds = parseInt(parts[0], 10) || 0;
  const piasters = parts.length > 1 ? parseInt(parts[1].padEnd(2, '0').slice(0, 2), 10) : 0;
  return pounds * 100 + piasters;
}

/**
 * Converts integer piasters (150000) to standard decimal string ("1500.00").
 * Cites: data-model.md §4.
 */
export function piastersToEgp(piasters: number): string {
  const safePiasters = Math.max(0, Math.round(piasters));
  const pounds = Math.floor(safePiasters / 100);
  const cents = safePiasters % 100;
  return `${pounds}.${cents.toString().padStart(2, '0')}`;
}

/**
 * Computes line total for a cart item in exact decimal string format.
 * Cites: data-model.md §4.
 */
export function computeLineTotalEgp(unitPriceEgp: string, quantity: number): string {
  if (quantity <= 0) return '0.00';
  const unitPiasters = egpToPiasters(unitPriceEgp);
  const totalPiasters = unitPiasters * quantity;
  return piastersToEgp(totalPiasters);
}

/**
 * Computes cart subtotal for an array of items in exact decimal string format.
 * Cites: data-model.md §4.
 */
export function computeCartSubtotalEgp(items: CartItem[]): string {
  const subtotalPiasters = items.reduce((sum, item) => {
    return sum + egpToPiasters(item.unitPriceEgp) * item.quantity;
  }, 0);
  return piastersToEgp(subtotalPiasters);
}
