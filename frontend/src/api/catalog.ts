import { apiClient, API_BASE_URL } from './client';
import { Category, Product, PaginatedResponse } from '../types/catalog';

/**
 * Catalog API operations citing contracts/api-client-contract.json
 */

/**
 * Fetches all 11 standardized service categories.
 */
export async function getCategories(): Promise<Category[]> {
  return apiClient<Category[]>('/categories/');
}

/**
 * Fetches active products with optional category filtering and custom page size.
 * Defaults to page_size=100 to allow in-memory single-batch client preloading.
 */
export async function getProducts(params?: {
  category?: string;
  page_size?: number;
}): Promise<PaginatedResponse<Product>> {
  const queryParams = new URLSearchParams();
  const pageSize = params?.page_size ?? 100;
  queryParams.set('page_size', pageSize.toString());

  if (params?.category) {
    queryParams.set('category', params.category);
  }

  return apiClient<PaginatedResponse<Product>>(`/products/?${queryParams.toString()}`);
}

/**
 * Fetches details for a single educational service by unique slug.
 */
export async function getProductDetail(slug: string): Promise<Product> {
  return apiClient<Product>(`/products/${encodeURIComponent(slug)}/`);
}

/**
 * Generates direct image URL for a product slug.
 */
export function getProductImageUrl(slug: string): string {
  return `${API_BASE_URL}/products/${encodeURIComponent(slug)}/image/`;
}
