import { cachedFetch as fetch } from '@/lib/cached-fetch';
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('zerify_token') || localStorage.getItem('token') : null;

  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const base = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const target = new URL(url, base);
  const api = new URL(API_BASE, base);
  if (!API_BASE.startsWith('/') && token && target.origin === api.origin && target.pathname.startsWith(`${api.pathname.replace(/\/$/, '')}/`) && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const errorMsg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message || 'API Request Failed';
    throw Object.assign(new Error(errorMsg), { status: res.status });
  }

  return data;
}

export { API_BASE };
