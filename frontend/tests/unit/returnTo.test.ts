import { describe, expect, it } from 'vitest';
import { sanitizeReturnTo } from '../../src/utils/returnTo';

describe('sanitizeReturnTo', () => {
  it('allows valid same-origin relative paths', () => {
    expect(sanitizeReturnTo('/en/checkout', 'en')).toBe('/en/checkout');
    expect(sanitizeReturnTo('/ar/orders/123?tab=receipt', 'ar')).toBe('/ar/orders/123?tab=receipt');
    expect(sanitizeReturnTo('/en/dashboard#milestones', 'en')).toBe('/en/dashboard#milestones');
  });

  it('falls back to /:lang/dashboard when empty or null', () => {
    expect(sanitizeReturnTo(null, 'en')).toBe('/en/dashboard');
    expect(sanitizeReturnTo(undefined, 'ar')).toBe('/ar/dashboard');
    expect(sanitizeReturnTo('   ', 'en')).toBe('/en/dashboard');
  });

  it('rejects open-redirect payloads', () => {
    expect(sanitizeReturnTo('//evil.example', 'en')).toBe('/en/dashboard');
    expect(sanitizeReturnTo('https://evil.example/en/checkout', 'en')).toBe('/en/dashboard');
    expect(sanitizeReturnTo('http://evil.example', 'ar')).toBe('/ar/dashboard');
    expect(sanitizeReturnTo('javascript:alert(1)', 'en')).toBe('/en/dashboard');
    expect(sanitizeReturnTo('/\\evil.example', 'en')).toBe('/en/dashboard');
    expect(sanitizeReturnTo('/en/checkout\r\nLocation: https://evil.example', 'en')).toBe('/en/dashboard');
  });

  it('avoids login redirect loops', () => {
    expect(sanitizeReturnTo('/en/login', 'en')).toBe('/en/dashboard');
    expect(sanitizeReturnTo('/ar/register', 'ar')).toBe('/ar/dashboard');
  });
});
