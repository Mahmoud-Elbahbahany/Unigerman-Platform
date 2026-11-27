import React from 'react';
import { useTranslation } from 'react-i18next';
import { useCart } from '../../store/cartStore';
import { useLanguage } from '../../hooks/useLanguage';
import { Trash2, Plus, Minus, ArrowRight, ArrowLeft } from 'lucide-react';
import { formatEgpPrice, computeLineTotalEgp } from '../../utils/currency';

export const CheckoutSummary: React.FC = () => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const { items, increment, decrement, removeItem, subtotalEgp, totalEgp } = useCart();

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-100 shadow-xs">
      <h2 className="text-lg font-bold text-gray-900 mb-6 border-b border-gray-100 pb-4">
        {t('checkout.orderSummary')}
      </h2>

      <div className="divide-y divide-gray-100">
        {items.map((item) => {
          const title = lang === 'ar' ? item.titleAr || item.titleEn : item.titleEn || item.titleAr;
          const lineTotal = computeLineTotalEgp(item.unitPriceEgp, item.quantity);
          const formattedLineTotal = formatEgpPrice(lineTotal, lang);

          return (
            <div key={item.productId} className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-gray-900 leading-snug">
                    {title}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {formatEgpPrice(item.unitPriceEgp, lang)} × {item.quantity}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  className="text-gray-400 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-lg p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  aria-label={`${t('cart.removeItem')} - ${title}`}
                >
                  <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Stepper & Line Total Row */}
              <div className="flex items-center justify-between pt-1">
                <div className="inline-flex items-center border border-gray-200 rounded-lg bg-gray-50/60 p-0.5">
                  <button
                    type="button"
                    onClick={() => decrement(item.productId)}
                    className="w-10 h-10 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md text-gray-600 hover:bg-white hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500 cursor-pointer"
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

      {/* Totals Section */}
      <div className="mt-6 pt-6 border-t border-gray-100 space-y-2">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>{t('cart.subtotal')}</span>
          <span className="font-semibold text-gray-900" data-testid="cart-subtotal">{formatEgpPrice(subtotalEgp, lang)}</span>
        </div>
        <div className="flex items-center justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-100">
          <span>{t('cart.total')}</span>
          <span className="text-primary-700" data-testid="cart-total">{formatEgpPrice(totalEgp, lang)}</span>
        </div>
      </div>

      {/* Submission CTA */}
      <button
        type="button"
        disabled
        className="mt-6 w-full inline-flex items-center justify-center gap-2 bg-primary-600 text-white font-semibold py-3 px-6 rounded-xl min-h-[44px] shadow-xs opacity-80 cursor-not-allowed"
      >
        <span>{t('checkout.submitOrder')}</span>
        {isRtl ? (
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </button>
      <p className="text-[11px] text-gray-400 text-center mt-2">
        {lang === 'ar' ? 'بوابة الدفع الإلكتروني سيتم تفعيلها في الخطوة القادمة' : 'Payment gateway integration active in next step'}
      </p>
    </div>
  );
};
