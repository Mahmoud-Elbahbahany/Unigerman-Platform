import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../../store/cartStore';

export const CartBadge: React.FC = () => {
  const { t } = useTranslation();
  const { totalItems, toggleDrawer, isDrawerOpen } = useCart();

  return (
    <button
      type="button"
      onClick={toggleDrawer}
      aria-label={t('cart.title')}
      aria-expanded={isDrawerOpen}
      aria-haspopup="dialog"
      className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 rounded-xl text-gray-700 hover:text-primary-600 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 transition-colors cursor-pointer"
    >
      <ShoppingBag className="w-5 h-5 shrink-0" aria-hidden="true" />

      {totalItems > 0 && (
        <span
          data-testid="cart-badge-count"
          className="absolute -top-1 -end-1 bg-primary-600 text-white text-[11px] font-bold rounded-full h-5 min-w-[20px] px-1 inline-flex items-center justify-center shadow-xs ring-2 ring-white transform transition-transform duration-150 scale-100"
          aria-hidden="true"
        >
          {totalItems > 99 ? '99+' : totalItems}
        </span>
      )}
    </button>
  );
};
