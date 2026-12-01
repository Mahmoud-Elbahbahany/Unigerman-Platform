import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, ArrowRight, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

interface EmptyCartViewProps {
  onBrowseClick?: () => void;
  className?: string;
}

export const EmptyCartView: React.FC<EmptyCartViewProps> = ({
  onBrowseClick,
  className = '',
}) => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();

  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 bg-white rounded-2xl border border-gray-100 shadow-sm max-w-md mx-auto ${className}`}
    >
      <div className="w-16 h-16 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mb-5 shadow-sm">
        <ShoppingBag className="w-8 h-8" aria-hidden="true" />
      </div>

      <h2 className="text-xl font-bold text-gray-900 mb-2">
        {t('cart.emptyTitle')}
      </h2>

      <p className="text-sm text-gray-500 max-w-sm mb-6 leading-relaxed">
        {t('cart.emptyDesc')}
      </p>

      <Link
        to={`/${lang}/courses`}
        onClick={onBrowseClick}
        className="inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-6 py-2.5 rounded-xl min-h-[44px] min-w-[44px] shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
      >
        <span>{t('cart.browseCatalog')}</span>
        {isRtl ? (
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </Link>
    </div>
  );
};
