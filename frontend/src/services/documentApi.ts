/**
 * Student Document Vault API service.
 *
 * Citing contracts/auth-api.json & Constitution Principle I (PostgreSQL bytea <= 5 MB).
 */

import { API_BASE_URL, apiClient, getCsrfToken } from '../api/client';
import { DocumentCategory, StudentDocument } from '../types/auth';

export interface ApiDocumentResponse {
  id: string;
  category: DocumentCategory;
  filename: string;
  file_size_bytes: number;
  mime_type: 'image/jpeg' | 'image/png' | 'application/pdf';
  uploaded_at: string;
}

export function mapDocumentResponse(data: ApiDocumentResponse): StudentDocument {
  return {
    id: data.id,
    category: data.category,
    filename: data.filename,
    fileSizeBytes: data.file_size_bytes,
    mimeType: data.mime_type,
    uploadedAt: data.uploaded_at,
  };
}

export const documentApi = {
  /** List all active documents owned by the student */
  async listDocuments(): Promise<StudentDocument[]> {
    const res = await apiClient<ApiDocumentResponse[]>('/documents/');
    return res.map(mapDocumentResponse);
  },

  /** Upload a document to the student vault via multipart/form-data */
  async uploadDocument(file: File, category: DocumentCategory): Promise<StudentDocument> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    const csrfToken = getCsrfToken();
    if (csrfToken) {
      headers['X-CSRFToken'] = csrfToken;
    }

    const res = await apiClient<ApiDocumentResponse>('/documents/', {
      method: 'POST',
      headers,
      body: formData,
    });
    return mapDocumentResponse(res);
  },

  /** Hard-delete document from vault */
  async deleteDocument(id: string): Promise<void> {
    await apiClient<void>(`/documents/${id}/`, {
      method: 'DELETE',
    });
  },

  /** Construct download URL for document */
  getDocumentDownloadUrl(id: string): string {
    return `${API_BASE_URL}/documents/${id}/`;
  },

  /** Construct inline preview URL for document */
  getDocumentPreviewUrl(id: string): string {
    return `${API_BASE_URL}/documents/${id}/preview/`;
  },
};
