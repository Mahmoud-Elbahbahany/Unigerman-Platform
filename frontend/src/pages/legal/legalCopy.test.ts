import { describe, expect, it } from 'vitest';
import en from '../../locales/en/translation.json';
import ar from '../../locales/ar/translation.json';

const required = [
  '14',
  '181',
  'UniAssist',
  'Sperrkonto',
];

describe('legal copy', () => {
  it('states the consumer and privacy rules in both languages', () => {
    for (const pack of [en.legal, ar.legal]) {
      const text = `${pack.refundBody} ${pack.privacyBody} ${pack.termsBody}`;
      for (const phrase of required) {
        expect(text).toContain(phrase);
      }
      expect(text.includes('Cairo') || text.includes('القاهرة')).toBe(true);
    }
  });
});
