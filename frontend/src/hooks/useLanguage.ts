import { useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SupportedLanguage, TextDirection } from '../types/i18n';
import { updateDocumentDirection } from '../i18n';

export function useLanguage() {
  const { lang = 'en' } = useParams<{ lang?: string }>();
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const currentLang: SupportedLanguage = lang === 'ar' ? 'ar' : 'en';
  const direction: TextDirection = currentLang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    if (i18n.language !== currentLang) {
      void i18n.changeLanguage(currentLang);
    }
    updateDocumentDirection(currentLang);
    document.title =
      currentLang === 'ar'
        ? 'يوني جيرمان مصر — دورات اللغة الألمانية والاستشارات الأكاديمية'
        : 'UniGerman Egypt — German Language & Academic Advisory';
  }, [currentLang, i18n]);

  const switchLanguage = (newLang: SupportedLanguage) => {
    if (newLang === currentLang) return;

    // Preserves the path and query parameters, only swapping the language prefix
    const currentPath = location.pathname;
    let newPath: string;

    if (currentPath.startsWith(`/${currentLang}`)) {
      newPath = currentPath.replace(`/${currentLang}`, `/${newLang}`);
    } else if (currentPath === '/') {
      newPath = `/${newLang}`;
    } else {
      newPath = `/${newLang}${currentPath}`;
    }

    const fullTarget = `${newPath}${location.search}${location.hash}`;
    navigate(fullTarget);
  };

  return {
    lang: currentLang,
    direction,
    isRtl: direction === 'rtl',
    switchLanguage,
  };
}
