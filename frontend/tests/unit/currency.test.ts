import { describe, it, expect } from 'vitest';
import { formatEgpPrice } from '../../src/utils/currency';

describe('formatEgpPrice utility', () => {
  it('formats whole number decimal strings with thousands separator and EGP in English', () => {
    expect(formatEgpPrice('450.00', 'en')).toBe('450.00 EGP');
    expect(formatEgpPrice('12500.00', 'en')).toBe('12,500.00 EGP');
    expect(formatEgpPrice('32800.00', 'en')).toBe('32,800.00 EGP');
  });

  it('formats whole number decimal strings with thousands separator and ج.م in Arabic', () => {
    expect(formatEgpPrice('450.00', 'ar')).toBe('450.00 ج.م');
    expect(formatEgpPrice('12500.00', 'ar')).toBe('12,500.00 ج.م');
    expect(formatEgpPrice('32800.00', 'ar')).toBe('32,800.00 ج.م');
  });

  it('uses Western digits (0-9) in both English and Arabic views', () => {
    const enResult = formatEgpPrice('19500.00', 'en');
    const arResult = formatEgpPrice('19500.00', 'ar');

    expect(enResult).toMatch(/^19,500\.00 EGP$/);
    expect(arResult).toMatch(/^19,500\.00 ج\.م$/);
  });

  it('pads single-digit cents to 2 decimal places', () => {
    expect(formatEgpPrice('450.5', 'en')).toBe('450.50 EGP');
    expect(formatEgpPrice('450', 'ar')).toBe('450.00 ج.م');
  });

  it('handles null, undefined, or empty string gracefully', () => {
    expect(formatEgpPrice(null, 'en')).toBe('0.00 EGP');
    expect(formatEgpPrice(undefined, 'ar')).toBe('0.00 ج.م');
    expect(formatEgpPrice('', 'en')).toBe('0.00 EGP');
  });
});
