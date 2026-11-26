/**
 * Canonical catalog domain types citing data-model.md §1.1
 */

/**
 * Category entity as delivered by GET /api/v1/categories/
 * Cites: Category.id, Category.nameEn, Category.nameAr, Category.sortOrder
 */
export interface Category {
  id: string; // Slug identifier, e.g. "german-language"
  nameEn: string;
  nameAr: string;
  sortOrder: number;
}

/**
 * Product entity as delivered by GET /api/v1/products/ and GET /api/v1/products/:slug/
 * Cites: Product.id, Product.slug, Product.categoryId, Product.titleEn, Product.titleAr,
 * Product.descriptionEn, Product.descriptionAr, Product.priceEgp, Product.hasImage,
 * Product.isActive, Product.createdAt
 */
export interface Product {
  id: string; // UUID string
  slug: string; // Unique URL slug
  categoryId: string; // Category slug reference
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceEgp: string; // Exact decimal string, e.g. "450.00", "32800.00"
  hasImage: boolean;
  isActive: boolean;
  createdAt: string; // ISO 8601 timestamp string
}

/**
 * Paginated API envelope for GET /api/v1/products/
 * Cites: PaginatedResponse (count, next, previous, results)
 */
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/**
 * Projection of a category for interactive category filter pills.
 */
export interface CategoryPillViewModel {
  id: string;
  label: string; // Localized name according to active language
  sortOrder: number;
  isSelected: boolean;
}

/**
 * Projection of a product card for catalog grid display.
 */
export interface ProductCardViewModel {
  id: string;
  slug: string;
  categoryId: string;
  categoryName: string; // Localized category name
  title: string; // Localized title
  description: string; // Localized description
  priceFormatted: string; // e.g. "450.00 EGP" or "450.00 ج.م"
  imageUrl: string | null; // e.g. "/api/v1/products/:slug/image/" or fallback
  hasImage: boolean;
}

/**
 * Universal async screen state representation.
 * Cites: AsyncState
 */
export type AsyncStatus = 'idle' | 'loading' | 'error' | 'empty' | 'success';

export type AsyncState<T> =
  | { status: 'idle'; data?: undefined; error?: undefined }
  | { status: 'loading'; data?: undefined; error?: undefined }
  | { status: 'error'; data?: undefined; error: Error; retry: () => void }
  | { status: 'empty'; data?: undefined; error?: undefined; message: string; actionLabel?: string; onAction?: () => void }
  | { status: 'success'; data: T; error?: undefined };
