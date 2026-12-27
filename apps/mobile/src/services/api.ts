import { API_URL } from '@/lib/config';

const TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data?: any,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const session = {
  setToken(token: string | null) {
    accessToken = token;
  },
  /** Called once when the API rejects the current session. */
  onUnauthorized(handler: (() => void) | null) {
    onUnauthorized = handler;
  },
};

const SERVER_TROUBLE = 'Zerify is having trouble right now. Please try again shortly.';

function errorMessage(data: any, status: number): string {
  // A 500 is an unplanned failure: its text is meant for developers.
  if (status === 500) return SERVER_TROUBLE;
  if (Array.isArray(data?.message)) return data.message.join(', ');
  if (typeof data?.message === 'string' && data.message) return data.message;
  return status > 500 ? SERVER_TROUBLE : 'Something went wrong. Please try again.';
}

export async function apiRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const isForm = options.body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json', ...(options.headers as Record<string, string>) };
  // FormData needs the runtime to add its own multipart boundary.
  if (options.body && !isForm) headers['Content-Type'] = 'application/json';
  const token = accessToken;
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), isForm ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS);
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_URL}${endpoint}`, { ...options, headers, signal: controller.signal });
    text = await response.text();
  } catch {
    throw new ApiError(
      controller.signal.aborted ? 'The request took too long. Please try again.' : 'Cannot reach Zerify. Check your internet connection and try again.',
      0,
    );
  } finally {
    clearTimeout(timer);
  }

  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    if (response.status === 401 && token && token === accessToken) onUnauthorized?.();
    throw new ApiError(errorMessage(data, response.status), response.status, data);
  }
  return data as T;
}

const send = (method: string) => <T = any>(endpoint: string, body?: unknown) =>
  apiRequest<T>(endpoint, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const api = { get: <T = any>(endpoint: string) => apiRequest<T>(endpoint), post: send('POST'), put: send('PUT'), patch: send('PATCH'), delete: send('DELETE') };

export const messageOf = (error: unknown, fallback = 'Something went wrong. Please try again.') =>
  error instanceof Error && error.message ? error.message : fallback;
