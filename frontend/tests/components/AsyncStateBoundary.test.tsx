import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { AsyncStateBoundary } from '../../src/components/common/AsyncStateBoundary';

describe('AsyncStateBoundary component', () => {
  it('renders default skeleton grid when isLoading is true', () => {
    renderWithProviders(
      <AsyncStateBoundary isLoading={true} isError={false}>
        <div>Success Content</div>
      </AsyncStateBoundary>
    );

    const skeletons = screen.getAllByRole('status', { name: /Loading service card/i });
    expect(skeletons.length).toBe(6);
    expect(screen.queryByText('Success Content')).not.toBeInTheDocument();
  });

  it('renders custom loading fallback when provided and isLoading is true', () => {
    renderWithProviders(
      <AsyncStateBoundary
        isLoading={true}
        isError={false}
        loadingFallback={<div data-testid="custom-spinner">Custom Loading...</div>}
      >
        <div>Success Content</div>
      </AsyncStateBoundary>
    );

    expect(screen.getByTestId('custom-spinner')).toBeInTheDocument();
    expect(screen.getByText('Custom Loading...')).toBeInTheDocument();
    expect(screen.queryByText('Success Content')).not.toBeInTheDocument();
  });

  it('renders ErrorCard with retry trigger when isError is true', () => {
    const handleRetry = vi.fn();
    renderWithProviders(
      <AsyncStateBoundary
        isLoading={false}
        isError={true}
        error={new Error('Service 502 Bad Gateway')}
        onRetry={handleRetry}
      >
        <div>Success Content</div>
      </AsyncStateBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Service 502 Bad Gateway')).toBeInTheDocument();
    expect(screen.queryByText('Success Content')).not.toBeInTheDocument();

    const retryButton = screen.getByRole('button', { name: /Try Again/i });
    expect(retryButton).toBeInTheDocument();
    fireEvent.click(retryButton);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('renders EmptyState view when isEmpty is true', () => {
    const handleEmptyAction = vi.fn();
    renderWithProviders(
      <AsyncStateBoundary
        isLoading={false}
        isError={false}
        isEmpty={true}
        emptyTitle="No Services Found"
        emptyDescription="Please check back later."
        emptyActionLabel="Explore All"
        onEmptyAction={handleEmptyAction}
      >
        <div>Success Content</div>
      </AsyncStateBoundary>
    );

    expect(screen.getByText('No Services Found')).toBeInTheDocument();
    expect(screen.getByText('Please check back later.')).toBeInTheDocument();
    expect(screen.queryByText('Success Content')).not.toBeInTheDocument();

    const actionButton = screen.getByRole('button', { name: /Explore All/i });
    fireEvent.click(actionButton);
    expect(handleEmptyAction).toHaveBeenCalledTimes(1);
  });

  it('renders children content when request succeeds without errors or empty state', () => {
    renderWithProviders(
      <AsyncStateBoundary isLoading={false} isError={false} isEmpty={false}>
        <div data-testid="children-content">Catalog Services Available</div>
      </AsyncStateBoundary>
    );

    expect(screen.getByTestId('children-content')).toBeInTheDocument();
    expect(screen.getByText('Catalog Services Available')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
