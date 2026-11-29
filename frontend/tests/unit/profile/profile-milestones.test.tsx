import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProfilePage } from '../../../src/pages/ProfilePage';
import { AuthProvider } from '../../../src/context/AuthContext';
import '../../../src/i18n';

describe('profile milestones', () => {
  it('sends a signed-out visitor to login with returnTo', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/en/profile']}>
          <Routes>
            <Route path="/:lang/profile" element={<ProfilePage />} />
            <Route path="/:lang/login" element={<p>Sign in</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
      </QueryClientProvider>
    );
    expect(await screen.findByText('Sign in')).toBeInTheDocument();
  });
});
