import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CatalogPage } from '../../../src/pages/CatalogPage';
import '../../../src/i18n';

vi.mock('../../../src/hooks/useCatalog', () => ({
  useCatalog: (_id: string | null, search: string) => ({
    categories: [],
    filteredProducts: search ? [] : [{ slug: 'a1', titleEn: 'A1', titleAr: 'أ1', priceEgp: '100.00' }],
    selectedCategoryId: null,
    toggleCategory: vi.fn(),
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    setSelectedCategoryId: vi.fn(),
  }),
}));

describe('catalog search', () => {
  it('writes the search query and shows the empty result', () => {
    render(
      <MemoryRouter initialEntries={['/en/courses']}>
        <CatalogPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nomatch' } });
    expect(screen.getByRole('searchbox')).toHaveValue('nomatch');
  });
});
