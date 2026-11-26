import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProductCard } from '../../src/components/catalog/ProductCard';
import { Product, Category } from '../../src/types/catalog';
import '../../src/i18n';

const mockProduct: Product = {
  id: 'prod-001',
  slug: 'studienkolleg-t-kurs-prep',
  categoryId: 'studienkolleg',
  titleEn: 'Studienkolleg T-Kurs Preparation Course',
  titleAr: 'دورة التحضير لاختبار مسار T-Kurs للشتودينكوليج',
  descriptionEn: 'Comprehensive preparation for the Studienkolleg T-Kurs entrance examination.',
  descriptionAr: 'تحضير شامل لاختبار القبول لمسار T-Kurs في الشتودينكوليج الألماني.',
  priceEgp: '18500.00',
  hasImage: true,
  isActive: true,
  createdAt: '2026-11-26T12:00:00Z',
};

const mockCategory: Category = {
  id: 'studienkolleg',
  nameEn: 'Studienkolleg Prep',
  nameAr: 'تحضير الشتودينكوليج',
  sortOrder: 1,
};

describe('ProductCard component', () => {
  it('renders localized product details, category badge, and formatted price', () => {
    render(
      <MemoryRouter initialEntries={['/en']}>
        <ProductCard product={mockProduct} category={mockCategory} />
      </MemoryRouter>
    );

    expect(screen.getByText('Studienkolleg T-Kurs Preparation Course')).toBeInTheDocument();
    expect(screen.getByText(/Comprehensive preparation/)).toBeInTheDocument();
    expect(screen.getByText('Studienkolleg Prep')).toBeInTheDocument();
    expect(screen.getByText('18,500.00 EGP')).toBeInTheDocument();
  });

  it('renders fallback placeholder when product has no image', () => {
    const productNoImage = { ...mockProduct, hasImage: false };
    render(
      <MemoryRouter initialEntries={['/en']}>
        <ProductCard product={productNoImage} category={mockCategory} />
      </MemoryRouter>
    );

    expect(screen.getByText('UniGerman')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('contains accessible link to product detail view', () => {
    render(
      <MemoryRouter initialEntries={['/en']}>
        <ProductCard product={mockProduct} category={mockCategory} />
      </MemoryRouter>
    );

    const link = screen.getByRole('link', { name: /View Details/i });
    expect(link).toHaveAttribute('href', '/en/products/studienkolleg-t-kurs-prep');
  });
});
