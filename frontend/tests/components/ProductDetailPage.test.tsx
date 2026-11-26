import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProductDetailPage } from '../../src/pages/ProductDetailPage';
import * as catalogApi from '../../src/api/catalog';
import { ApiError } from '../../src/api/client';
import '../../src/i18n';

vi.mock('../../src/api/catalog');

describe('ProductDetailPage component', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });
  });

  const renderWithProviders = (slug = 'studienkolleg-t-kurs-prep', lang = 'en') => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/${lang}/products/${slug}`]}>
          <Routes>
            <Route path="/:lang/products/:slug" element={<ProductDetailPage />} />
            <Route path="/:lang" element={<div>Catalog Home</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  it('renders skeleton loader while fetching product data', () => {
    vi.mocked(catalogApi.getProductDetail).mockReturnValue(new Promise(() => {})); // Never resolves

    renderWithProviders();
    expect(screen.getByRole('status', { name: /Loading product details/i })).toBeInTheDocument();
  });

  it('renders complete product syllabus and formatted price on successful resolution', async () => {
    vi.mocked(catalogApi.getProductDetail).mockResolvedValue({
      id: 'prod-001',
      slug: 'studienkolleg-t-kurs-prep',
      categoryId: 'studienkolleg',
      titleEn: 'Studienkolleg T-Kurs Preparation Course',
      titleAr: 'دورة التحضير لاختبار مسار T-Kurs للشتودينكوليج',
      descriptionEn: 'Full syllabus for physics, mathematics, and technical German.',
      descriptionAr: 'منهاج متكامل للفيزياء والرياضيات والألمانية التقنية.',
      priceEgp: '18500.00',
      hasImage: false,
      isActive: true,
      createdAt: '2026-11-26T12:00:00Z',
    });

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText('Studienkolleg T-Kurs Preparation Course')).toBeInTheDocument();
    });

    expect(screen.getByText('18,500.00 EGP')).toBeInTheDocument();
    expect(screen.getByText(/Full syllabus for physics/)).toBeInTheDocument();
  });

  it('renders dedicated Service Not Found view when API returns 404', async () => {
    vi.mocked(catalogApi.getProductDetail).mockRejectedValue(
      new ApiError('Product not found', 404)
    );

    renderWithProviders('unknown-slug');

    await waitFor(() => {
      expect(screen.getByText('Service Not Found')).toBeInTheDocument();
    });

    expect(screen.getByText(/The requested educational service could not be located/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Services Catalog/i })).toBeInTheDocument();
  });

  it('renders ErrorCard with Retry button when API encounters network failure', async () => {
    vi.mocked(catalogApi.getProductDetail).mockRejectedValue(
      new ApiError('Network connection failed', 0)
    );

    renderWithProviders();

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      },
      { timeout: 3000 }
    );

    expect(screen.getByRole('button', { name: /Try Again/i })).toBeInTheDocument();
  });
});
