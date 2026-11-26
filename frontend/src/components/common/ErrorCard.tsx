import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

export interface ErrorCardProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorCard: React.FC<ErrorCardProps> = ({
  title,
  message,
  onRetry,
  className,
}) => {
  const { t } = useTranslation();

  return (
    <div
      role="alert"
      className={cn(
        'bg-red-50 border border-red-200 rounded-xl p-6 text-center max-w-lg mx-auto shadow-sm',
        className
      )}
    >
      <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
        <AlertCircle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-semibold text-red-900 mb-2">
        {title || t('states.connectionError')}
      </h3>
      <p className="text-sm text-red-700 mb-6">
        {message || t('states.connectionError')}
      </p>
      {onRetry && (
        <Button
          onClick={onRetry}
          variant="primary"
          className="bg-red-600 hover:bg-red-700 focus-visible:ring-red-500"
        >
          <RotateCcw className="w-4 h-4 me-2" aria-hidden="true" />
          {t('states.retry')}
        </Button>
      )}
    </div>
  );
};
