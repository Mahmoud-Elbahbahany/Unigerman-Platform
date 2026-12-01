import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { X, Trash2, Plus, Minus, ArrowRight, ArrowLeft } from 'lucide-react';
import { useCart } from '../../store/cartStore';
import { useLanguage } from '../../hooks/useLanguage';
import { EmptyCartView } from './EmptyCartView';
import { formatEgpPrice, computeLineTotalEgp } from '../../utils/currency';

export const CartDrawer: React.FC = () => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    increment,
    decrement,
    removeItem,
    subtotalEgp,
    totalItems,
  } = useCart();

  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Close on Escape key & autofocus close button on open
  useEffect(() => {
    if (!isDrawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDrawer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    // Autofocus close button for accessibility
    setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 50);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('cart.title')}
      className="fixed inset-0 z-50 flex"
    >
      {/* Backdrop */}
      <div
        data-testid="cart-drawer-backdrop"
        onClick={closeDrawer}
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-200"
        aria-hidden="true"
      />

      {/* Drawer Panel: mirrors RTL dynamically */}
      <div
        data-testid="cart-drawer-panel"
        className={`fixed inset-y-0 ${
          isRtl ? 'left-0' : 'right-0'
        } ltr:right-0 rtl:left-0 w-full max-w-md bg-white shadow-2xl flex flex-col z-50 h-full overflow-hidden border-s border-gray-200 transition-transform duration-200 ${
          isRtl ? 'slide-in-from-left' : 'slide-in-from-right'
        } duration-200`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 min-h-[64px]">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-gray-900">{t('cart.title')}</h2>
            {totalItems > 0 && (
              <span className="text-xs font-semibold text-primary-600 bg-primary-50 px-2 py-0.5 rounded-full">
                {t('cart.itemsCount', { count: totalItems })}
              </span>
            )}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeDrawer}
            aria-label={t('cart.close')}
            className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {items.length === 0 ? (
            <div className="py-8">
              <EmptyCartView onBrowseClick={closeDrawer} />
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {items.map((item) => {
                const title = lang === 'ar' ? item.titleAr || item.titleEn : item.titleEn || item.titleAr;
                const lineTotal = computeLineTotalEgp(item.unitPriceEgp, item.quantity);
                const formattedLineTotal = formatEgpPrice(lineTotal, lang);

                return (
                  <div key={item.productId} className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2">
                          {title}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {formatEgpPrice(item.unitPriceEgp, lang)} × {item.quantity}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`${t('cart.removeItem')} - ${title}`}
                        className="text-gray-400 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-lg p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Stepper & Line Total */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-gray-200 rounded-lg bg-gray-50/60 p-0.5">
                        <button
                          type="button"
                          onClick={() => decrement(item.productId)}
                          disabled={item.quantity <= 1}
                          className="w-10 h-10 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md text-gray-600 hover:bg-white hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          aria-label={`${t('cart.decreaseQuantity')} - ${title}`}
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <span className="w-8 text-center text-xs font-bold text-gray-900 tabular-nums">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          disabled={item.quantity >= 10}
                          onClick={() => increment(item.productId)}
                          className="w-10 h-10 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md text-gray-600 hover:bg-white hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500 cursor-pointer"
                          aria-label={`${t('cart.increaseQuantity')} - ${title}`}
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="text-sm font-bold text-primary-700">
                        {formattedLineTotal}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer (when cart is not empty) */}
        {items.length > 0 && (
          <div className="p-6 border-t border-gray-100 bg-gray-50/50 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600 font-medium">{t('cart.subtotal')}</span>
              <span
                data-testid="drawer-subtotal"
                className="text-base font-bold text-gray-900"
              >
                {formatEgpPrice(subtotalEgp, lang)}
              </span>
            </div>

            <Link
              to={`/${lang}/create-order`}
              onClick={closeDrawer}
              className="w-full inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3 px-6 rounded-xl min-h-[44px] shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
            >
              <span>{t('cart.proceedToCheckout')}</span>
              {isRtl ? (
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
