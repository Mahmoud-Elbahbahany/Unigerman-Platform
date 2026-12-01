import React from 'react';
import { Category } from '../../types/catalog';
import { useLanguage } from '../../hooks/useLanguage';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/cn';

export interface CategoryPillsProps {
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string) => void;
  className?: string;
}

export const CategoryPills: React.FC<CategoryPillsProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  className,
}) => {
  const { lang } = useLanguage();
  const { t } = useTranslation();

  return (
    <nav
      className={cn('flex items-center gap-2 overflow-x-auto py-2 no-scrollbar', className)}
      aria-label="Category Filters"
    >
      {/* "All" reset pill */}
      <button
        type="button"
        onClick={() => {
          if (selectedCategoryId !== null) {
            onSelectCategory(selectedCategoryId); // toggle off
          }
        }}
        className={cn(
          'inline-flex items-center justify-center px-4 py-2 rounded-full text-sm font-medium transition-all shrink-0 min-h-[44px] min-w-[44px] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
          selectedCategoryId === null
            ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:text-gray-900'
        )}
        aria-pressed={selectedCategoryId === null}
      >
        {t('catalog.allCategories')}
      </button>

      {/* 11 Category Pills */}
      {categories.map((category) => {
        const isSelected = selectedCategoryId === category.id;
        const label = lang === 'ar' ? category.nameAr : category.nameEn;

        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelectCategory(category.id)}
            className={cn(
              'inline-flex items-center justify-center px-4 py-2 rounded-full text-sm font-medium transition-all shrink-0 min-h-[44px] min-w-[44px] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              isSelected
                ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:text-gray-900'
            )}
            aria-pressed={isSelected}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );
};
