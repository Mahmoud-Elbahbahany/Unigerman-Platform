import React from 'react';
import { useTranslation } from 'react-i18next';
import { useCart } from '../../store/cartStore';
import { Plus, Minus, ShoppingBag } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

interface QuantityStepperProps {
  product: {
    id: string;
    slug: string;
    titleEn: string;
    titleAr: string;
    priceEgp: string;
    imageUrl?: string;
  };
  variant?: 'card' | 'detail';
  className?: string;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  product,
  variant = 'card',
  className = '',
}) => {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const { getItemQuantity, addItem, increment, decrement } = useCart();

  const quantity = getItemQuantity(product.id);
  const title = lang === 'ar' ? product.titleAr || product.titleEn : product.titleEn || product.titleAr;

  if (quantity === 0) {
    return (
      <button
        type="button"
        onClick={() => addItem(product)}
        className={`inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-xl transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 min-h-[44px] cursor-pointer ${
          variant === 'detail' ? 'px-8 py-3 text-base w-full sm:w-auto' : 'px-4 py-2 text-sm w-full'
        } ${className}`}
        aria-label={`${t('cart.enrollNow')} - ${title}`}
      >
        <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{t('cart.enrollNow')}</span>
      </button>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-between border border-gray-200 rounded-xl bg-gray-50/80 p-1 min-h-[44px] ${
        variant === 'detail' ? 'w-full sm:w-48' : 'w-full'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => decrement(product.id)}
        disabled={quantity <= 1}
        className="w-10 h-10 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white text-gray-700 hover:text-gray-900 hover:bg-gray-100 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 cursor-pointer"
        aria-label={`${t('cart.decreaseQuantity')} - ${title}`}
      >
        <Minus className="w-4 h-4 shrink-0" aria-hidden="true" />
      </button>

      <span
        className="font-bold text-gray-900 text-sm px-3 tabular-nums select-none"
        aria-live="polite"
        aria-atomic="true"
      >
        {quantity}
      </span>

      <button
        type="button"
        disabled={quantity >= 10}
        onClick={() => increment(product.id)}
        className="w-10 h-10 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white text-gray-700 hover:text-gray-900 hover:bg-gray-100 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 cursor-pointer"
        aria-label={`${t('cart.increaseQuantity')} - ${title}`}
      >
        <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
      </button>
    </div>
  );
};
