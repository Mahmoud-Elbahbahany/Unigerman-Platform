import React from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  RefreshCw,
  ShoppingBag,
  Upload,
} from 'lucide-react';
import { DashboardUnauthorizedError, useStudentDashboard } from '../api/studentDashboard';

export const StudentDashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang = 'en' } = useParams<{ lang?: string }>();
  const location = useLocation();
  const safeLang = lang === 'ar' ? 'ar' : 'en';
  const { data, isLoading, isError, error, refetch } = useStudentDashboard();

  if (isError && error instanceof DashboardUnauthorizedError) {
    const target = `${location.pathname}${location.search}`;
    return <Navigate to={`/${safeLang}/login?returnTo=${encodeURIComponent(target)}`} replace />;
  }

  if (isLoading) {
    return (
      <section
        className="mx-auto max-w-6xl px-4 py-10"
        aria-busy="true"
        aria-label={t('dashboard.loading', 'Loading dashboard')}
      >
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-48 animate-pulse rounded-2xl bg-brand-border/40" />
          ))}
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center" role="alert">
        <h1 className="text-2xl font-bold text-brand-primary">
          {t('dashboard.errorTitle', 'Unable to load your dashboard')}
        </h1>
        <p className="mt-2 text-sm text-brand-muted">
          {t('dashboard.errorBody', 'Please check your connection and try again.')}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-button bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t('common.retry', 'Retry')}
        </button>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-brand-primary sm:text-3xl">
            {t('dashboard.title', 'Student Tracking Dashboard')}
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            {t('dashboard.subtitle', 'Track your orders, document vault, and admissions milestones.')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-button border border-brand-border bg-white px-4 py-2 text-sm font-semibold text-brand-primary hover:bg-brand-page"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t('common.refresh', 'Refresh')}
        </button>
      </header>

      {/* Admissions Milestones */}
      <section
        aria-labelledby="milestones-heading"
        className="rounded-2xl border border-brand-border bg-white p-6 shadow-card"
      >
        <h2 id="milestones-heading" className="text-lg font-bold text-brand-primary">
          {t('dashboard.milestones.title', 'Admissions Milestones')}
        </h2>
        {data.milestones.error ? (
          <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-rose-50 p-4 text-sm text-brand-error" role="alert">
            <span>{data.milestones.error}</span>
            <button type="button" onClick={() => void refetch()} className="min-h-[44px] font-semibold underline">
              {t('common.retry', 'Retry')}
            </button>
          </div>
        ) : (
          <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(data.milestones.data ?? []).map((m) => (
              <li
                key={m.key}
                className="flex flex-col gap-2 rounded-xl border border-brand-border/70 bg-brand-page/50 p-4"
              >
                <div className="flex items-center gap-2 font-bold text-brand-primary">
                  {m.status === 'completed' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  ) : m.status === 'current' ? (
                    <Clock className="h-5 w-5 text-amber-600" aria-hidden="true" />
                  ) : (
                    <Circle className="h-5 w-5 text-brand-muted" aria-hidden="true" />
                  )}
                  <span>{t(`dashboard.milestones.${m.key}.label`, m.key.replace('_', ' '))}</span>
                </div>
                <p className="text-xs text-brand-muted">{t(m.advisory_key, m.status)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Orders Section */}
        <section
          aria-labelledby="orders-heading"
          className="rounded-2xl border border-brand-border bg-white p-6 shadow-card"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="orders-heading" className="flex items-center gap-2 text-lg font-bold text-brand-primary">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              {t('dashboard.orders.title', 'My Orders')}
            </h2>
            <Link
              to={`/${safeLang}/courses`}
              className="text-sm font-semibold text-brand-primary underline"
            >
              {t('dashboard.orders.browseCourses', 'Browse Courses')}
            </Link>
          </div>

          {data.orders.error ? (
            <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-rose-50 p-4 text-sm text-brand-error" role="alert">
              <span>{data.orders.error}</span>
              <button type="button" onClick={() => void refetch()} className="min-h-[44px] font-semibold underline">
                {t('common.retry', 'Retry')}
              </button>
            </div>
          ) : !data.orders.data || data.orders.data.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-brand-border p-6 text-center">
              <p className="text-sm text-brand-muted">
                {t('dashboard.orders.empty', 'You have no orders yet. Browse courses to enroll.')}
              </p>
              <Link
                to={`/${safeLang}/courses`}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-button bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
              >
                {t('dashboard.orders.browseCourses', 'Browse Courses')}
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-brand-border">
              {data.orders.data.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-brand-primary">{order.reference}</p>
                    <p className="text-xs text-brand-muted">
                      {order.total_egp} EGP · {order.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {order.invoice_url && (
                      <Link
                        to={`/${safeLang}/orders/${order.reference}`}
                        className="inline-flex min-h-[44px] items-center rounded-button border border-brand-border px-3 text-xs font-semibold text-brand-primary"
                      >
                        {t('dashboard.orders.viewInvoice', 'Invoice')}
                      </Link>
                    )}
                    {order.can_retry_payment && (
                      <Link
                        to={`/${safeLang}/orders/${order.reference}`}
                        className="inline-flex min-h-[44px] items-center rounded-button bg-brand-primary px-3 text-xs font-semibold text-white"
                      >
                        {t('dashboard.orders.retryPayment', 'Retry Payment')}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Document Vault Section */}
        <section
          aria-labelledby="vault-heading"
          className="rounded-2xl border border-brand-border bg-white p-6 shadow-card"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="vault-heading" className="flex items-center gap-2 text-lg font-bold text-brand-primary">
              <FileText className="h-5 w-5" aria-hidden="true" />
              {t('dashboard.vault.title', 'Document Vault')}
            </h2>
            <Link
              to={`/${safeLang}/profile`}
              className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-brand-primary underline"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {t('dashboard.vault.manage', 'Upload / Manage')}
            </Link>
          </div>

          {data.document_vault.error ? (
            <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-rose-50 p-4 text-sm text-brand-error" role="alert">
              <span>{data.document_vault.error}</span>
              <button type="button" onClick={() => void refetch()} className="min-h-[44px] font-semibold underline">
                {t('common.retry', 'Retry')}
              </button>
            </div>
          ) : data.document_vault.data ? (
            <div className="mt-4 space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold text-brand-primary">
                  <span>
                    {data.document_vault.data.completed_count} / {data.document_vault.data.total_required}{' '}
                    {t('dashboard.vault.requiredUploaded', 'required documents uploaded')}
                  </span>
                  <span>{data.document_vault.data.completeness_percent}%</span>
                </div>
                <div
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-brand-border/50"
                  role="progressbar"
                  aria-valuenow={data.document_vault.data.completeness_percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full bg-brand-primary transition-all"
                    style={{ width: `${data.document_vault.data.completeness_percent}%` }}
                  />
                </div>
              </div>

              <ul className="divide-y divide-brand-border">
                {data.document_vault.data.items.map((item, idx) => (
                  <li key={`${item.document_type}-${idx}`} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-sm font-medium text-brand-text">
                      {t(item.label_key, item.document_type)}
                    </span>
                    {item.status === 'uploaded' && item.preview_url ? (
                      <a
                        href={item.preview_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center text-xs font-semibold text-emerald-700 underline"
                      >
                        {t('dashboard.vault.preview', 'Preview')}
                      </a>
                    ) : (
                      <Link
                        to={`/${safeLang}/profile`}
                        className="inline-flex min-h-[44px] items-center text-xs font-semibold text-brand-primary underline"
                      >
                        {t('dashboard.vault.upload', 'Upload')}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
};
