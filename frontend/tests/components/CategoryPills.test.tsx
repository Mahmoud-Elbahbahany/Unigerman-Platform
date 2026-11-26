import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CategoryPills } from '../../src/components/catalog/CategoryPills';
import { Category } from '../../src/types/catalog';
import '../../src/i18n';

const mockCategories: Category[] = [
  { id: 'german-language', nameEn: 'German Language', nameAr: 'اللغة الألمانية', sortOrder: 1 },
  { id: 'consultations', nameEn: 'Consultations', nameAr: 'الاستشارات', sortOrder: 2 },
  { id: 'visa-bureaucracy', nameEn: 'Visa & Bureaucracy', nameAr: 'التأشيرة والمعاملات', sortOrder: 3 },
];

describe('CategoryPills component', () => {
  it('renders all categories and the All Services pill', () => {
    const onSelect = vi.fn();
    render(
      <MemoryRouter initialEntries={['/en']}>
        <CategoryPills
          categories={mockCategories}
          selectedCategoryId={null}
          onSelectCategory={onSelect}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('All Services')).toBeInTheDocument();
    expect(screen.getByText('German Language')).toBeInTheDocument();
    expect(screen.getByText('Consultations')).toBeInTheDocument();
    expect(screen.getByText('Visa & Bureaucracy')).toBeInTheDocument();
  });

  it('indicates active selected category pill via aria-pressed', () => {
    const onSelect = vi.fn();
    render(
      <MemoryRouter initialEntries={['/en']}>
        <CategoryPills
          categories={mockCategories}
          selectedCategoryId="german-language"
          onSelectCategory={onSelect}
        />
      </MemoryRouter>
    );

    const allPill = screen.getByText('All Services');
    const germanPill = screen.getByText('German Language');
    const visaPill = screen.getByText('Visa & Bureaucracy');

    expect(allPill).toHaveAttribute('aria-pressed', 'false');
    expect(germanPill).toHaveAttribute('aria-pressed', 'true');
    expect(visaPill).toHaveAttribute('aria-pressed', 'false');
  });

  it('triggers onSelectCategory callback when clicking a pill', () => {
    const onSelect = vi.fn();
    render(
      <MemoryRouter initialEntries={['/en']}>
        <CategoryPills
          categories={mockCategories}
          selectedCategoryId={null}
          onSelectCategory={onSelect}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText('Visa & Bureaucracy'));
    expect(onSelect).toHaveBeenCalledWith('visa-bureaucracy');
  });
});
