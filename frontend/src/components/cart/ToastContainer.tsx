import React from 'react';
import { useTranslation } from 'react-i18next';
import { useCart } from '../../store/cartStore';
import { Undo2, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { t } = useTranslation();
  const { undoItem, undoRemove, clearUndo } = useCart();

  if (!undoItem) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 start-6 z-50 flex items-center gap-3 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-xl max-w-sm border border-gray-700/60 transition-all animate-in fade-in slide-in-from-bottom-3 duration-200"
    >
      <span className="text-sm font-medium">
        {t('cart.itemRemoved')}
      </span>

      <div className="flex items-center gap-1.5 ms-auto">
        <button
          type="button"
          onClick={undoRemove}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-400 hover:text-primary-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 rounded-lg px-2.5 py-1.5 min-h-[44px] min-w-[44px] cursor-pointer transition-colors"
          aria-label={t('cart.undo')}
        >
          <Undo2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('cart.undo')}</span>
        </button>

        <button
          type="button"
          onClick={clearUndo}
          className="inline-flex items-center justify-center text-gray-400 hover:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 rounded-lg p-1.5 min-h-[44px] min-w-[44px] cursor-pointer transition-colors"
          aria-label={t('cart.close')}
        >
          <X className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
