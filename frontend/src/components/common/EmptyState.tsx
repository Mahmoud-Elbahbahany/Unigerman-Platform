import React from 'react';
import { useTranslation } from 'react-i18next';
import { FolderSearch } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

export interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  className,
}) => {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      className={cn(
        'bg-white border border-gray-200 rounded-xl p-8 text-center max-w-md mx-auto my-6 shadow-sm',
        className
      )}
    >
      <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-500">
        <FolderSearch className="w-7 h-7" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">
        {title || t('catalog.emptyCategoryTitle')}
      </h3>
      <p className="text-sm text-gray-600 mb-6">
        {description || t('catalog.emptyCategoryDesc')}
      </p>
      {onAction && (
        <Button onClick={onAction} variant="secondary">
          {actionLabel || t('catalog.resetFilter')}
        </Button>
      )}
    </div>
  );
};
