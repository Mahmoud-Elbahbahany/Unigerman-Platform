import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProductDetailPage } from '../../../src/pages/ProductDetailPage';
import { cartStore } from '../../../src/store/cartStore';
import '../../../src/i18n';

vi.mock('../../../src/hooks/useProductDetail', () => ({
  useProductDetail: () => ({
    data: {
      slug: 'a1',
      titleEn: 'A1 Course',
      titleAr: 'دورة',
      descriptionEn: '',
      descriptionAr: '',
      priceEgp: '100.00',
      categoryId: '1',
    },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

describe('course detail', () => {
  it('shows editorial fallbacks and keeps quantity at 1', () => {
    cartStore.clearCart();
    cartStore.addItem({ id: '1', slug: 'a1', titleEn: 'A1', titleAr: 'دورة', priceEgp: '100.00' });
    cartStore.decrement('1');
    expect(cartStore.getItemQuantity('1')).toBe(1);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/en/courses/a1']}>
          <Routes>
            <Route path="/:lang/courses/:slug" element={<ProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('Academic roadmap')).toBeInTheDocument();
  });
});
