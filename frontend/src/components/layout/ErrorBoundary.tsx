import React from 'react';
import i18n from '../../i18n';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      const isAr = i18n.language?.startsWith('ar');
      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center bg-brand-page px-4 text-center text-brand-text"
        >
          <h1 className="text-2xl font-bold text-brand-deep">
            {isAr ? 'حدث خطأ غير متوقع' : 'Something went wrong'}
          </h1>
          <p className="mt-2 max-w-md text-sm text-gray-600">
            {isAr
              ? 'يرجى إعادة تحميل الصفحة للمتابعة.'
              : 'Please reload the page to continue.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-brand-primary px-6 py-2.5 text-sm font-semibold text-white"
          >
            {isAr ? 'إعادة التحميل' : 'Reload page'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
