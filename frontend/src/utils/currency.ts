import { SupportedLanguage } from '../types/i18n';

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
  const decimalPart = parts.length > 1 ? parts[1].padEnd(2, '0') : '00';

  // Add thousands separators to integer part using regex
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const suffix = lang === 'ar' ? 'ج.م' : 'EGP';

  return `${formattedInteger}.${decimalPart} ${suffix}`;
}
