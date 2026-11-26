/**
 * Canonical i18n domain types citing data-model.md §1.1
 */

/**
 * Supported UI languages across the application.
 * Cites: LocaleConfig.code
 */
export type SupportedLanguage = 'en' | 'ar';

/**
 * Text directionality for layout mirroring.
 * Cites: LocaleConfig.direction
 */
export type TextDirection = 'ltr' | 'rtl';

/**
 * Locale configuration attributes.
 */
export interface LocaleConfig {
  code: SupportedLanguage;
  direction: TextDirection;
  htmlLang: string;
  displayName: string;
  fontFamily: string;
}
