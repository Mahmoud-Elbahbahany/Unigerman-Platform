import React from 'react';
import { useTranslation } from 'react-i18next';

export const Footer: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-sm text-gray-500 space-y-2">
        <p>{t('footer.copyright')}</p>
        <p className="text-xs text-gray-400">{t('footer.monetaryNotice')}</p>
      </div>
    </footer>
  );
};
