/**
 * Base HTTP API client citing contracts/api-client-contract.json
 * 
 * Enforces credentials: 'include' for cross-origin session cookies per Constitution Principle III.
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(^|;)\s*csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[2]) : null;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const defaultHeaders: Record<string, string> = {
    'Accept': 'application/json',
  };

  const method = (options.method || 'GET').toUpperCase();
  const isStateChanging = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  if (isStateChanging) {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      defaultHeaders['X-CSRFToken'] = csrfToken;
    }
  }

  if (options.body && typeof options.body === 'string') {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  const config: RequestInit = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...(options.headers as Record<string, string>),
    },
    credentials: 'include', // Enforce cookies on every request per Principle III
  };

  try {
    const response = await fetch(url, config);

    // Handle 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    const contentType = response.headers.get('content-type');
    const isJson = contentType && contentType.includes('application/json');

    if (!response.ok) {
      let errorData: unknown = null;
      let errorMessage = `API request failed with status ${response.status}`;

      if (isJson) {
        errorData = await response.json();
        if (typeof errorData === 'object' && errorData !== null) {
          if ('error' in errorData && typeof (errorData as { error: unknown }).error === 'string') {
            errorMessage = (errorData as { error: string }).error;
          } else if ('detail' in errorData && typeof (errorData as { detail: unknown }).detail === 'string') {
            errorMessage = (errorData as { detail: string }).detail;
          }
        }
      } else {
        const text = await response.text();
        if (text) {
          errorMessage = text;
        }
      }

      throw new ApiError(errorMessage, response.status, errorData);
    }

    if (isJson) {
      return (await response.json()) as T;
    }

    return (await response.text()) as unknown as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Network disconnection or DNS failure
    throw new ApiError(
      error instanceof Error ? error.message : 'Network connection failed',
      0
    );
  }
}
