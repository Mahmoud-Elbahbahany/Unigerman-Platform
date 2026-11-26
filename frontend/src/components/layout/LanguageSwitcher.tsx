import React from 'react';
import { useLanguage } from '../../hooks/useLanguage';
import { Globe } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface LanguageSwitcherProps {
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ className }) => {
  const { lang, switchLanguage } = useLanguage();
  const nextLang = lang === 'en' ? 'ar' : 'en';
  const label = lang === 'en' ? 'العربية' : 'English';

  return (
    <button
      onClick={() => switchLanguage(nextLang)}
      className={cn(
        'inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm font-medium border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 min-h-[44px] min-w-[44px] shadow-sm',
        className
      )}
      aria-label={`Switch language to ${label}`}
      type="button"
    >
      <Globe className="w-4 h-4 me-1.5 text-primary-600 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
};
