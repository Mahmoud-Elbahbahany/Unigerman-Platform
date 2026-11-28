import React from 'react';
import { useTranslation } from 'react-i18next';
import { CartItem } from '../../types/cart';
import { SupportedLanguage } from '../../types/i18n';
import { formatEgpPrice, computeLineTotalEgp, computeCartSubtotalEgp } from '../../utils/currency';

interface CheckoutReviewTableProps {
  items: CartItem[];
}

export const CheckoutReviewTable: React.FC<CheckoutReviewTableProps> = ({ items }) => {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.language.startsWith('ar') ? 'ar' : 'en') as SupportedLanguage;
  const isRTL = currentLang === 'ar';

  const subtotal = computeCartSubtotalEgp(items);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-gray-100">
        <h3 className="text-lg font-bold text-gray-900">{t('checkout.orderSummary')}</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-start border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/70 text-gray-600 font-medium">
              <th scope="col" className="py-3 px-4 sm:px-6 text-start">
                {t('checkout.service')}
              </th>
              <th scope="col" className="py-3 px-3 text-center">
                {t('checkout.quantity')}
              </th>
              <th scope="col" className="py-3 px-4 text-end">
                {t('checkout.price')}
              </th>
              <th scope="col" className="py-3 px-4 sm:px-6 text-end">
                {t('checkout.lineTotal')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((item) => {
              const title = isRTL ? item.titleAr : item.titleEn;
              const lineTotal = computeLineTotalEgp(item.unitPriceEgp, item.quantity);

              return (
                <tr key={item.productId} className="hover:bg-gray-50/50 transition-colors">
                  <td className="py-3.5 px-4 sm:px-6">
                    <div className="font-medium text-gray-900 line-clamp-2">{title}</div>
                  </td>
                  <td className="py-3.5 px-3 text-center font-medium text-gray-700">
                    {item.quantity}
                  </td>
                  <td className="py-3.5 px-4 text-end text-gray-600 tabular-nums">
                    {formatEgpPrice(item.unitPriceEgp, currentLang)}
                  </td>
                  <td className="py-3.5 px-4 sm:px-6 text-end font-semibold text-gray-900 tabular-nums">
                    {formatEgpPrice(lineTotal, currentLang)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-gray-50/80 font-bold border-t-2 border-gray-100 text-base">
              <td colSpan={3} className="py-4 px-4 sm:px-6 text-start text-gray-900">
                {t('cart.total')}
              </td>
              <td className="py-4 px-4 sm:px-6 text-end text-primary-700 tabular-nums">
                {formatEgpPrice(subtotal, currentLang)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
