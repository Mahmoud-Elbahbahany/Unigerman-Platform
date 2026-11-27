import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { AuthProvider } from '../../src/context/AuthContext';
import { DocumentVaultView } from '../../src/components/profile/DocumentVaultView';
import { documentApi } from '../../src/services/documentApi';
import { StudentDocument } from '../../src/types/auth';

vi.mock('../../src/services/documentApi', () => ({
  documentApi: {
    listDocuments: vi.fn(),
    uploadDocument: vi.fn(),
    deleteDocument: vi.fn(),
    getDocumentDownloadUrl: vi.fn((id: string) => `/api/v1/documents/${id}/`),
    getDocumentPreviewUrl: vi.fn((id: string) => `/api/v1/documents/${id}/preview/`),
  },
}));

vi.mock('../../src/services/authApi', () => ({
  authApi: {
    getCsrfCookie: vi.fn().mockResolvedValue({ csrfToken: 'fake-csrf' }),
    getCurrentUser: vi.fn().mockResolvedValue({
      id: 'usr-1',
      email: 'student@example.com',
      isEmailVerified: true,
      dateJoined: '2026-11-27T00:00:00Z',
    }),
  },
}));

const mockDocuments: StudentDocument[] = [
  {
    id: 'doc-1',
    category: 'high_school_transcript',
    filename: 'transcript.pdf',
    fileSizeBytes: 204800,
    mimeType: 'application/pdf',
    uploadedAt: '2026-11-27T10:00:00Z',
  },
  {
    id: 'doc-2',
    category: 'passport',
    filename: 'passport.jpg',
    fileSizeBytes: 102400,
    mimeType: 'image/jpeg',
    uploadedAt: '2026-11-27T11:00:00Z',
  },
];

describe('DocumentVaultView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders document list with filenames and categories', async () => {
    vi.mocked(documentApi.listDocuments).mockResolvedValueOnce(mockDocuments);

    renderWithProviders(
      <AuthProvider>
        <DocumentVaultView />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('transcript.pdf')).toBeInTheDocument();
      expect(screen.getByText('passport.jpg')).toBeInTheDocument();
      expect(screen.getByText('2 / 10 Documents')).toBeInTheDocument();
    });
  });

  it('renders empty vault message when no documents exist', async () => {
    vi.mocked(documentApi.listDocuments).mockResolvedValueOnce([]);

    renderWithProviders(
      <AuthProvider>
        <DocumentVaultView />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/No documents uploaded/i)).toBeInTheDocument();
    });
  });

  it('triggers delete confirmation dialog and calls deleteDocument', async () => {
    vi.mocked(documentApi.listDocuments).mockResolvedValueOnce(mockDocuments);
    vi.mocked(documentApi.deleteDocument).mockResolvedValueOnce();

    renderWithProviders(
      <AuthProvider>
        <DocumentVaultView />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('transcript.pdf')).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByTitle(/Delete|حذف/i);
    fireEvent.click(deleteButtons[0]);

    // Confirm dialog appears
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const confirmBtn = within(dialog).getByRole('button', { name: /^Delete$|^حذف$/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(documentApi.deleteDocument).toHaveBeenCalledWith('doc-1');
    });
  });
});
