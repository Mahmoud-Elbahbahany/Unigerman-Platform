import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { GuestBoundaryGuard } from '../../src/routes/index';

const mockUseAuth = vi.fn();

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

const LoginProbe: React.FC = () => {
  const location = useLocation();
  return <div data-testid="login-probe">{location.pathname + location.search}</div>;
};

describe('GuestBoundaryGuard', () => {
  it('renders loading fallback with zero protected UI flash while auth is loading', () => {
    mockUseAuth.mockReturnValue({ user: null, isLoading: true });
    render(
      <MemoryRouter initialEntries={['/en/checkout']}>
        <Routes>
          <Route
            path="/:lang/checkout"
            element={
              <GuestBoundaryGuard>
                <div data-testid="protected-ui">Secret Checkout</div>
              </GuestBoundaryGuard>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByTestId('protected-ui')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('redirects unauthenticated guests to /:lang/login?returnTo=<encoded_path>', () => {
    mockUseAuth.mockReturnValue({ user: null, isLoading: false });
    render(
      <MemoryRouter initialEntries={['/ar/checkout?coupon=1']}>
        <Routes>
          <Route
            path="/:lang/checkout"
            element={
              <GuestBoundaryGuard>
                <div data-testid="protected-ui">Secret Checkout</div>
              </GuestBoundaryGuard>
            }
          />
          <Route path="/:lang/login" element={<LoginProbe />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByTestId('protected-ui')).toBeNull();
    expect(screen.getByTestId('login-probe').textContent).toBe(
      '/ar/login?returnTo=%2Far%2Fcheckout%3Fcoupon%3D1'
    );
  });

  it('renders protected UI for authenticated students', () => {
    mockUseAuth.mockReturnValue({ user: { id: 'u1', email: 's@example.com' }, isLoading: false });
    render(
      <MemoryRouter initialEntries={['/en/dashboard']}>
        <Routes>
          <Route
            path="/:lang/dashboard"
            element={
              <GuestBoundaryGuard>
                <div data-testid="protected-ui">Student Dashboard</div>
              </GuestBoundaryGuard>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('protected-ui').textContent).toBe('Student Dashboard');
  });
});
