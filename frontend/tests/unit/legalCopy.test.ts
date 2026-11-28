import { describe, expect, it } from 'vitest';
import en from '../../src/locales/en/translation.json';
import ar from '../../src/locales/ar/translation.json';

describe('legal copy', () => {
  it('states the consumer and privacy rules in both languages', () => {
    const english = `${en.legal.refundBody} ${en.legal.privacyBody} ${en.legal.termsBody}`;
    expect(english).toContain('181');
    expect(english).toContain('UniAssist');
    expect(english).toContain('Sperrkonto');
    expect(english).toContain('Cairo');
    const arabic = `${ar.legal.refundBody} ${ar.legal.privacyBody} ${ar.legal.termsBody}`;
    expect(arabic).toContain('181');
    expect(arabic).toContain('يوني أسيست');
    expect(arabic).toContain('الحساب المغلق');
    expect(arabic).toContain('القاهرة');
  });
});
