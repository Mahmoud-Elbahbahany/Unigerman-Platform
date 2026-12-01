/**
 * Base HTTP API client citing contracts/api-client-contract.json
 * 
 * Enforces credentials: 'include' for cross-origin session cookies per Constitution Principle III.
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let cachedCsrfToken: string | null = null;

export function clearCsrfToken(): void {
  cachedCsrfToken = null;
}

export function getCsrfToken(): string | null {
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(/(^|;)\s*csrftoken=([^;]+)/);
    if (match) return decodeURIComponent(match[2]);
  }
  return cachedCsrfToken;
}

async function fetchCsrfToken(): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/csrf/`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { csrfToken?: string };
    if (typeof data.csrfToken === 'string' && data.csrfToken) {
      cachedCsrfToken = data.csrfToken;
      return cachedCsrfToken;
    }
  } catch {
    // Ignore fallback fetch errors
  }
  return null;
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
  options: RequestInit = {},
  _csrfRetried = false
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const defaultHeaders: Record<string, string> = {
    'Accept': 'application/json',
  };

  const method = (options.method || 'GET').toUpperCase();
  const isStateChanging = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  if (isStateChanging) {
    const csrfToken = getCsrfToken() ?? (await fetchCsrfToken());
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

    // Single guarded 403 CSRF retry on state-changing requests (FR-030, M-10)
    if (response.status === 403 && isStateChanging && !_csrfRetried) {
      clearCsrfToken();
      await fetchCsrfToken();
      return apiClient<T>(endpoint, options, true);
    }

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
          const rec = errorData as Record<string, unknown>;
          if (typeof rec.error === 'string') {
            errorMessage = rec.error;
          } else if (typeof rec.detail === 'string') {
            errorMessage = rec.detail;
          } else if (typeof rec.message === 'string') {
            errorMessage = rec.message;
          } else if (typeof rec.fields === 'object' && rec.fields !== null) {
            const firstField = Object.values(rec.fields as Record<string, unknown>).find(
              (v) => Array.isArray(v) && typeof v[0] === 'string'
            ) as string[] | undefined;
            if (firstField?.[0]) errorMessage = firstField[0];
          } else {
            const firstDrf = Object.values(rec).find(
              (v) => Array.isArray(v) && typeof v[0] === 'string'
            ) as string[] | undefined;
            if (firstDrf?.[0]) errorMessage = firstDrf[0];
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
