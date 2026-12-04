import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';
import { FileQuestion, ArrowLeft, ArrowRight } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-6 text-gray-500 shadow-sm">
        <FileQuestion className="w-8 h-8" aria-hidden="true" />
      </div>
      <h1 className="text-3xl font-bold text-gray-900 mb-2">
        {t('states.serviceNotFound')}
      </h1>
      <p className="text-gray-600 max-w-md mb-8">
        {t('states.serviceNotFoundDesc')}
      </p>
      <Link
        to={`/${lang}/courses`}
        className="inline-flex items-center justify-center px-5 py-2.5 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 active:bg-primary-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 min-h-[44px] shadow-sm"
      >
        {isRtl ? (
          <ArrowRight className="w-5 h-5 me-2 shrink-0" aria-hidden="true" />
        ) : (
          <ArrowLeft className="w-5 h-5 me-2 shrink-0" aria-hidden="true" />
        )}
        <span>{t('states.backToCatalog')}</span>
      </Link>
    </div>
  );
};
