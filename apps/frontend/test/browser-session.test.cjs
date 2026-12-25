const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const { NextRequest } = require('next/server');

require.extensions['.ts'] = (module, filename) => module._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
  filename,
);

const proxy = require('../src/app/api/backend/[...path]/route.ts');
const originalFetch = global.fetch;
const originalEnv = process.env.NODE_ENV;
const origin = 'https://app.example.test';

afterEach(() => {
  global.fetch = originalFetch;
  if (originalEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalEnv;
});

function request(path, options = {}) {
  const { method = 'POST', headers = {}, originHeader = origin } = options;
  return [
    new NextRequest(origin + '/api/backend/' + path, {
      method, headers: { Origin: originHeader, ...headers },
    }),
    { params: Promise.resolve({ path: path.split('/') }) },
  ];
}

test('keeps login bearer credentials in a secure HTTP-only cookie, including case variants', async () => {
  process.env.NODE_ENV = 'production';
  global.fetch = async () => Response.json({ accessToken: 'secret-jwt', user: { id: 'a' } });
  const response = await proxy.POST(...request('AUTH/LOGIN'));
  assert.deepEqual(await response.json(), { user: { id: 'a' } });
  const cookies = response.headers.getSetCookie();
  const session = cookies.find((line) => line.startsWith('zerify_browser_session='));
  assert.match(session, /zerify_browser_session=secret-jwt/);
  assert.match(session, /HttpOnly/);
  assert.match(session, /Secure/);
  assert.match(session, /SameSite=lax/i);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('rejects cross-origin writes before sending credentials upstream', async () => {
  global.fetch = async () => { throw new Error('Unexpected upstream call'); };
  const response = await proxy.POST(...request('auth/logout', {
    originHeader: 'https://other.example.test',
    headers: { Cookie: 'zerify_browser_session=secret-jwt' },
  }));
  assert.equal(response.status, 403);
});

test('forwards the session server-side and clears cookies once logout is accepted', async () => {
  global.fetch = async (target, init) => {
    assert.equal(target.pathname, '/api/v1/auth/logout');
    assert.equal(init.headers.get('authorization'), 'Bearer secret-jwt');
    assert.equal(init.headers.has('cookie'), false);
    return Response.json({ success: true });
  };
  const response = await proxy.POST(...request('auth/logout', {
    headers: { Cookie: 'zerify_browser_session=secret-jwt', Authorization: 'Bearer forged' },
  }));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /zerify_browser_session=.*Max-Age=0/i);
});

async function forwardedClient(env, headers) {
  const names = ['VERCEL', 'AMPLIFY_DEPLOYMENT_ID', 'BROWSER_PROXY_RATE_LIMIT_SECRET'];
  const saved = names.map((name) => [name, process.env[name]]);
  for (const name of names) delete process.env[name];
  Object.assign(process.env, { BROWSER_PROXY_RATE_LIMIT_SECRET: 'test-secret' }, env);
  let proof;
  let calls = 0;
  global.fetch = async (_target, init) => {
    calls += 1;
    proof = init.headers.get('x-zerify-proxy-client');
    return Response.json({ message: 'no' }, { status: 401 });
  };
  try {
    const response = await proxy.POST(...request('auth/login', { headers }));
    assert.equal(response.status, 401);
    assert.equal(calls, 1);
  } finally {
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
  return proof ? proof.split('|')[1] : null;
}

test('signs the client address that Amplify sets at ingress', async () => {
  const amplify = { AMPLIFY_DEPLOYMENT_ID: 'deployment' };
  assert.equal(await forwardedClient(amplify, {
    'cloudfront-viewer-address': '203.0.113.7:62008',
    'x-forwarded-for': '6.6.6.6',
    'x-vercel-forwarded-for': '6.6.6.6',
  }), '203.0.113.7');
  assert.equal(await forwardedClient(amplify, {
    'cloudfront-viewer-address': '2001:db8::7:62008',
  }), '2001:db8::7');
  assert.equal(await forwardedClient(amplify, { 'x-forwarded-for': '6.6.6.6' }), null);
});

test('ignores client address headers that the current host does not control', async () => {
  const headers = { 'cloudfront-viewer-address': '6.6.6.6:1', 'x-vercel-forwarded-for': '203.0.113.9' };
  assert.equal(await forwardedClient({}, headers), null);
  assert.equal(await forwardedClient({ VERCEL: '1' }, headers), '203.0.113.9');
});
