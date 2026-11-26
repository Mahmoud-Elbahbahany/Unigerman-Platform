import React from 'react';
import { Product, Category } from '../../types/catalog';
import { ProductCard } from './ProductCard';
import { EmptyState } from '../common/EmptyState';
import { cn } from '../../utils/cn';

export interface ProductGridProps {
  products: Product[];
  categories: Category[];
  onResetFilter?: () => void;
  className?: string;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  categories,
  onResetFilter,
  className,
}) => {
  const categoryMap = React.useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((cat) => map.set(cat.id, cat));
    return map;
  }, [categories]);

  if (products.length === 0) {
    return <EmptyState onAction={onResetFilter} />;
  }

  return (
    <div
      className={cn(
        'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6',
        className
      )}
    >
      {products.map((product) => (
        <ProductCard
          key={product.id || product.slug}
          product={product}
          category={categoryMap.get(product.categoryId)}
        />
      ))}
    </div>
  );
};
