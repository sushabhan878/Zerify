import { createHmac, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, SESSION_SCOPE_COOKIE } from '../../../../lib/browser-session';

export const dynamic = 'force-dynamic';

const authPaths = new Set([
  'auth/login', 'auth/brand/login', 'auth/influencer/login',
  'auth/brand/register', 'auth/influencer/register', 'auth/google',
]);
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const forwardedHeaders = ['accept', 'accept-language', 'content-type', 'range', 'if-none-match', 'if-modified-since'];
const responseHeaders = ['content-type', 'content-disposition', 'content-range', 'accept-ranges', 'location'];
const sessionSeconds = 7 * 24 * 60 * 60;
const noStore = { 'Cache-Control': 'no-store' };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noStore });
}

// Each host overwrites its own header at ingress, so clients cannot forge it there.
// Elsewhere the headers are untrusted and ignored.
function trustedClientIp(headers: Headers) {
  if (process.env.VERCEL === '1') return headers.get('x-vercel-forwarded-for');
  if (process.env.AMPLIFY_DEPLOYMENT_ID) {
    // "address:port"; IPv6 addresses are not bracketed.
    return headers.get('cloudfront-viewer-address')?.replace(/:\d+$/, '') ?? null;
  }
  return null;
}

function setSession(response: NextResponse, token?: string) {
  const attributes = {
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: token ? sessionSeconds : 0,
  };
  response.cookies.set(SESSION_COOKIE, token ?? '', { ...attributes, httpOnly: true });
  response.cookies.set(SESSION_SCOPE_COOKIE, token ? randomUUID() : '', attributes);
  response.cookies.set('zerify_token', '', { path: '/', maxAge: 0 });
  return response;
}

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (path.some((part) => !part || part === '.' || part === '..' || /[\\/%]/.test(part))) {
    return json({ message: 'Invalid API path' }, 400);
  }
  if (!safeMethods.has(request.method) &&
      (request.headers.get('origin') !== request.nextUrl.origin ||
       request.headers.get('sec-fetch-site') === 'cross-site')) {
    return json({ message: 'Invalid request origin' }, 403);
  }

  const endpoint = path.join('/').toLowerCase();
  const authResponse = request.method === 'POST' && authPaths.has(endpoint);
  const logout = request.method === 'POST' && endpoint === 'auth/logout';
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  if (logout && !session) return setSession(json({ success: true }));

  try {
    const upstream = new URL(process.env.ZERIFY_BACKEND_URL || 'http://localhost:4000/api/v1');
    upstream.pathname = upstream.pathname.replace(/\/$/, '') + '/' + path.map(encodeURIComponent).join('/');
    upstream.search = request.nextUrl.search;
    const headers = new Headers();
    for (const name of forwardedHeaders) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const proxySecret = process.env.BROWSER_PROXY_RATE_LIMIT_SECRET;
    const clientIp = trustedClientIp(request.headers);
    if (proxySecret && clientIp && isIP(clientIp)) {
      const timestamp = Date.now().toString();
      const proof = createHmac('sha256', proxySecret)
        .update([timestamp, clientIp, request.method, upstream.pathname.toLowerCase()].join('|'))
        .digest('hex');
      headers.set('x-zerify-proxy-client', [timestamp, clientIp, proof].join('|'));
    }
    const authorization = request.headers.get('authorization');
    if (!authResponse) {
      if (authorization && !logout) headers.set('Authorization', authorization);
      else if (session) headers.set('Authorization', 'Bearer ' + session);
    }

    const init: RequestInit & { duplex?: 'half' } = {
      method: request.method, headers, cache: 'no-store', redirect: 'manual',
      signal: request.signal,
    };
    if (!safeMethods.has(request.method) && request.body) {
      init.body = request.body;
      init.duplex = 'half';
    }
    const response = await fetch(upstream, init);

    if (logout && (response.ok || response.status === 401)) return setSession(json({ success: true }));
    if (authResponse && response.ok) {
      const payload = await response.json();
      const { accessToken, ...publicResult } = payload;
      const result = json(publicResult, response.status);
      return typeof accessToken === 'string' && accessToken
        ? setSession(result, accessToken)
        : result;
    }

    const resultHeaders = new Headers(noStore);
    for (const name of responseHeaders) {
      const value = response.headers.get(name);
      if (value) resultHeaders.set(name, value);
    }
    return new NextResponse(response.body, { status: response.status, headers: resultHeaders });
  } catch {
    return json({ message: 'Zerify API is temporarily unavailable.' }, 502);
  }
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as PUT, proxy as DELETE, proxy as HEAD };
