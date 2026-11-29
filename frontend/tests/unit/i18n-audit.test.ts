import { describe, it, expect } from 'vitest';
import enTranslation from '../../src/locales/en/translation.json';
import arTranslation from '../../src/locales/ar/translation.json';

// Helper to recursively get all dot-notated keys from a nested object
function getNestedKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.keys(obj).reduce((res: string[], el: string) => {
    const val = obj[el];
    const newPrefix = prefix ? `${prefix}.${el}` : el;
    if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
      res.push(...getNestedKeys(val as Record<string, unknown>, newPrefix));
    } else {
      res.push(newPrefix);
    }
    return res;
  }, []);
}

// Helper to get value by dot path
function getValueByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce((acc: unknown, part: string) => {
    if (acc && typeof acc === 'object') {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

describe('i18n Localization Verification Audit (RSK-005 & SC-008)', () => {
  it('enforces 100% key parity between English and Arabic dictionaries', () => {
    const enKeys = getNestedKeys(enTranslation).sort();
    const arKeys = getNestedKeys(arTranslation).sort();

    expect(arKeys).toEqual(enKeys);
  });

  it('guarantees no English placeholder leakage in Arabic interface chrome', () => {
    const arKeys = getNestedKeys(arTranslation);
    const untranslatedValues: { key: string; value: string }[] = [];

    // Keys allowed to contain English words (e.g. language switcher showing target language "English")
    const allowedEnglishKeys = new Set([
      'nav.languageSwitch',
      'hero.vocabDe',
      'hero.cefr',
    ]);

    arKeys.forEach((key) => {
      if (allowedEnglishKeys.has(key)) return;

      const value = getValueByPath(arTranslation, key);
      if (typeof value === 'string') {
        // Strip i18next interpolation tags e.g. {{count}}, {{slug}}
        const sanitized = value.replace(/\{\{[^}]+\}\}/g, '');
        // Strip Arabic characters, numbers, common punctuation, symbols, and whitespace
        // Arabic Unicode range: \u0600-\u06FF, \u0750-\u077F, \u08A0-\u08FF, \uFB50-\uFDFF, \uFE70-\uFEFF
        const remainingLatin = sanitized.replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF0-9\s.,!?:;()©"'/\\-]/g, '');

        // If English letters remain, record untranslated leakage
        if (/[a-zA-Z]/.test(remainingLatin)) {
          untranslatedValues.push({ key, value });
        }
      }
    });

    expect(untranslatedValues).toEqual([]);
  });

function isNonEmpty(val: unknown): boolean {
  if (typeof val === "string") return val.trim().length > 0;
  if (Array.isArray(val)) {
    return (
      val.length > 0 &&
      val.every((item) => {
        if (typeof item === "string") return item.trim().length > 0;
        if (typeof item === "object" && item !== null) {
          return Object.values(item).every((v) => {
            if (typeof v === "string") return v.trim().length > 0;
            return true;
          });
        }
        return true;
      })
    );
  }
  return false;
}

  it('ensures all translation strings are non-empty', () => {
    const enKeys = getNestedKeys(enTranslation);
    const arKeys = getNestedKeys(arTranslation);

    enKeys.forEach((key) => {
      const val = getValueByPath(enTranslation, key);
      expect(isNonEmpty(val)).toBe(true);
    });

    arKeys.forEach((key) => {
      const val = getValueByPath(arTranslation, key);
      expect(isNonEmpty(val)).toBe(true);
    });
  });
});
