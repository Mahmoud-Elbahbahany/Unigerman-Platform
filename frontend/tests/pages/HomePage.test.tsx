import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HomePage } from '../../src/pages/HomePage';
import '../../src/i18n';

describe('HomePage', () => {
  it('shows the CEFR choices and the vocabulary word', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/en']}>
          <Routes>
            <Route path="/:lang" element={<HomePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.getByRole('button', { name: 'A1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'B2' })).toBeInTheDocument();
    expect(screen.getByText('Die Zukunft')).toBeInTheDocument();
  });
});
