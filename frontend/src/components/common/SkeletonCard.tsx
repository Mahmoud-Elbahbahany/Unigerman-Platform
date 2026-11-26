import React from 'react';
import { cn } from '../../utils/cn';

export interface SkeletonCardProps {
  className?: string;
  variant?: 'card' | 'detail' | 'pill';
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ className, variant = 'card' }) => {
  if (variant === 'pill') {
    return (
      <div
        className={cn(
          'h-11 w-28 bg-gray-200 rounded-full animate-pulse shrink-0',
          className
        )}
        role="status"
        aria-label="Loading..."
      />
    );
  }

  if (variant === 'detail') {
    return (
      <div
        className={cn('bg-white rounded-xl p-6 border border-gray-100 shadow-sm animate-pulse space-y-6', className)}
        role="status"
        aria-label="Loading product details..."
      >
        <div className="h-6 w-32 bg-gray-200 rounded-md" />
        <div className="h-10 w-3/4 bg-gray-200 rounded-lg" />
        <div className="h-4 w-full bg-gray-200 rounded" />
        <div className="h-4 w-5/6 bg-gray-200 rounded" />
        <div className="h-4 w-2/3 bg-gray-200 rounded" />
        <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
          <div className="h-8 w-36 bg-gray-200 rounded-md" />
          <div className="h-11 w-40 bg-gray-200 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'bg-white rounded-xl overflow-hidden border border-gray-100 shadow-sm animate-pulse flex flex-col justify-between p-5 space-y-4 min-h-[220px]',
        className
      )}
      role="status"
      aria-label="Loading service card..."
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-24 bg-gray-200 rounded-full" />
          <div className="h-5 w-16 bg-gray-200 rounded-md" />
        </div>
        <div className="h-6 w-5/6 bg-gray-200 rounded-md" />
        <div className="h-4 w-full bg-gray-200 rounded" />
        <div className="h-4 w-4/5 bg-gray-200 rounded" />
      </div>
      <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
        <div className="h-6 w-24 bg-gray-200 rounded" />
        <div className="h-9 w-24 bg-gray-200 rounded-lg" />
      </div>
    </div>
  );
};
