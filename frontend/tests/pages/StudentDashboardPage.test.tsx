import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { StudentDashboardPage } from '../../src/pages/StudentDashboardPage';

const mockUseStudentDashboard = vi.fn();

vi.mock('../../src/api/studentDashboard', () => ({
  useStudentDashboard: () => mockUseStudentDashboard(),
}));

const renderDashboard = (path = '/en/dashboard') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/:lang/dashboard" element={<StudentDashboardPage />} />
      </Routes>
    </MemoryRouter>
  );

describe('StudentDashboardPage', () => {
  it('renders loading state', () => {
    mockUseStudentDashboard.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    });
    renderDashboard();
    expect(document.querySelector('[aria-busy="true"]')).toBeTruthy();
  });

  it('renders partial failure without blanking healthy sections', () => {
    mockUseStudentDashboard.mockReturnValue({
      data: {
        orders: { data: null, error: 'Orders temporarily unavailable.' },
        document_vault: {
          data: {
            completed_count: 2,
            total_required: 4,
            completeness_percent: 50,
            items: [
              { document_type: 'passport', label_key: 'dashboard.vault.passport', status: 'uploaded', uploaded_at: null, preview_url: '/api/v1/documents/1/preview/' },
            ],
          },
          error: null,
        },
        milestones: {
          data: [{ key: 'account_verified', status: 'completed', advisory_key: 'done' }],
          error: null,
        },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    renderDashboard('/ar/dashboard');
    expect(screen.getByText('Orders temporarily unavailable.')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
  });
});
