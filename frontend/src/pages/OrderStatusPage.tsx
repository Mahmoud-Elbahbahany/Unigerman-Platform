import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { orderService } from '../services/orderService';

export const OrderStatusPage: React.FC = () => {
  const { lang = 'en', orderNumber = '' } = useParams<{ lang: string; orderNumber: string }>();
  const { t } = useTranslation();
  const [status, setStatus] = useState<string>('loading');
  const [totalEgp, setTotalEgp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!orderNumber) {
      setError(t('common.error'));
      setStatus('error');
      return;
    }

    const guestToken = sessionStorage.getItem(`guest_order_token:${orderNumber}`) || undefined;

    const load = async () => {
      try {
        const detail = await orderService.getOrderDetail(orderNumber, guestToken);
        if (cancelled) return;
        setStatus(detail.status || 'PENDING_PAYMENT');
        setTotalEgp(detail.totalAmountEgp ?? null);
      } catch {
        if (cancelled) return;
        setError(t('common.error'));
        setStatus('error');
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [orderNumber, t]);

  return (
    <section className="mx-auto max-w-2xl px-4 py-16">
      <div className="rounded-3xl border border-brand-border bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-brand-deep">{orderNumber}</h1>
        {status === 'loading' && (
          <p className="mt-4 text-gray-600" role="status">
            {t('common.loading')}
          </p>
        )}
        {status === 'error' && (
          <p className="mt-4 text-red-700" role="alert">
            {error}
          </p>
        )}
        {status !== 'loading' && status !== 'error' && (
          <div className="mt-4 space-y-2">
            <p className="text-lg font-medium text-brand-text">{status}</p>
            {totalEgp && <p className="text-gray-600">{totalEgp} EGP</p>}
          </div>
        )}
        <div className="mt-8">
          <Link
            to={`/${lang}/courses`}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-brand-primary px-6 py-2.5 text-sm font-semibold text-white"
          >
            {t('nav.courses', 'Courses')}
          </Link>
        </div>
      </div>
    </section>
  );
};
