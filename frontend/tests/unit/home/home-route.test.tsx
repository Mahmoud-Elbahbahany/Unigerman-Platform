import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes } from '../../../src/routes';
import '../../../src/i18n';

describe('home route', () => {
  it('redirects / directly to the English courses catalog (FR-001)', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const coursesLinks = await screen.findAllByRole('link', { name: /courses & catalog/i });
    expect(coursesLinks.some((link) => link.getAttribute('aria-current') === 'page')).toBe(true);
  });
});
