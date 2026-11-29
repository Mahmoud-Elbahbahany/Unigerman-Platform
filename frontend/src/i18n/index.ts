import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enTranslation from '../locales/en/translation.json';
import arTranslation from '../locales/ar/translation.json';
import { SupportedLanguage } from '../types/i18n';

export const defaultLanguage: SupportedLanguage = 'en';

export const resources = {
  en: { translation: enTranslation },
  ar: { translation: arTranslation },
} as const;

/**
 * Updates DOM document layout direction and language attribute dynamically.
 */
export function updateDocumentDirection(lang: SupportedLanguage): void {
  if (typeof document === 'undefined') return;

  const isRtl = lang === 'ar';
  document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
}

const bootLanguage: SupportedLanguage =
  typeof window !== 'undefined' && window.location.pathname.startsWith('/ar') ? 'ar' : defaultLanguage;

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: bootLanguage,
    fallbackLng: defaultLanguage,
    interpolation: {
      escapeValue: false, // React already safes from XSS
    },
  });

// Synchronize document direction on language changes
i18n.on('languageChanged', (lng) => {
  updateDocumentDirection(lng as SupportedLanguage);
});

export default i18n;
