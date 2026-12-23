// Run in Node with an isolated browser facade; never connects to real services.
const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { timeoutManager } = require("@tanstack/react-query");
// Browser GC timers should not keep this isolated Node test process alive.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => {
    const timer = setTimeout(callback, delay);
    timer.unref();
    return timer;
  },
  clearTimeout,
  setInterval: (callback, delay) => {
    const timer = setInterval(callback, delay);
    timer.unref();
    return timer;
  },
  clearInterval,
});
require.extensions[".ts"] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
      fileName: filename,
    }).outputText,
    filename,
  );

const { cachedFetch } = require("../src/lib/cached-fetch.ts");
const {
  cacheSession,
  getQueryClient,
  resetReadCache,
  invalidateReadGroups,
} = require("../src/lib/query-cache.ts");
const {
  readProfileCache,
  writeProfileCache,
  clearProfileCache,
} = require("../src/lib/profile-cache.ts");
const { readPolicy } = require("../src/lib/cache-policy.ts");
const {
  readMessageCache,
  writeMessageCache,
  clearMessageCache,
} = require("../src/lib/message-cache.ts");
const api = "http://localhost:4000/api/v1";
const originalFetch = global.fetch;
const auth = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("zerify_token")}` },
});
const tick = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
  global.window = Object.assign(new EventTarget(), {
    location: { origin: "http://localhost:3000" },
  });
  const data = new Map([
    ["zerify_token", "alice-token"],
    ["zerify_user", JSON.stringify({ id: "alice", role: "BRAND" })],
  ]);
  global.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
  cacheSession();
  resetReadCache();
  clearProfileCache();
  clearMessageCache();
});
afterEach(() => {
  getQueryClient().clear();
  global.fetch = originalFetch;
});

test("deduplicates repeated and concurrent reads while returning independently consumable Responses", async () => {
  let calls = 0;
  global.fetch = async () => {
    calls++;
    await tick();
    return Response.json({ calls });
  };
  const responses = await Promise.all([
    cachedFetch(`${api}/campaigns?page=1&sort=new`, auth()),
    cachedFetch(`${api}/campaigns?sort=new&page=1`, auth()),
  ]);
  assert.deepEqual(await responses[0].json(), { calls: 1 });
  assert.deepEqual(await responses[1].json(), { calls: 1 });
  assert.deepEqual(
    await (
      await cachedFetch(`${api}/campaigns?page=1&sort=new`, auth())
    ).json(),
    { calls: 1 },
  );
  assert.equal(calls, 1);
  await cachedFetch(`${api}/campaigns?page=2&sort=new`, auth());
  assert.equal(calls, 2);
});

test("expires read data and allows an explicit refresh", async () => {
  let calls = 0;
  global.fetch = async () => Response.json({ calls: ++calls });
  await cachedFetch(`${api}/campaigns`, auth());
  const query = getQueryClient().getQueryCache().getAll()[0];
  query.setState({ dataUpdatedAt: Date.now() - 20_000 });
  assert.equal(
    (await (await cachedFetch(`${api}/campaigns`, auth())).json()).calls,
    2,
  );
  await cachedFetch(`${api}/campaigns`, { ...auth(), cache: "reload" });
  assert.equal(calls, 3);
});

test("isolates accounts and aborts in-flight reads on account switching", async () => {
  let finish;
  global.fetch = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  const old = cachedFetch(`${api}/campaigns`, auth());
  const rejection = assert.rejects(old);
  await tick();
  localStorage.setItem("zerify_token", "bob-token");
  localStorage.setItem(
    "zerify_user",
    JSON.stringify({ id: "bob", role: "BRAND" }),
  );
  cacheSession();
  finish(Response.json({ owner: "alice" }));
  await rejection;
  global.fetch = async () => Response.json({ owner: "bob" });
  assert.equal(
    (await (await cachedFetch(`${api}/campaigns`, auth())).json()).owner,
    "bob",
  );
});

test("keeps anonymous and authenticated requests separate", async () => {
  let calls = 0;
  global.fetch = async (_input, init) => {
    calls++;
    return Response.json({ auth: Boolean(init.headers?.Authorization) });
  };
  await cachedFetch(`${api}/campaigns/discover`);
  const result = await (
    await cachedFetch(`${api}/campaigns/discover`, auth())
  ).json();
  assert.equal(result.auth, true);
  assert.equal(calls, 2);
});

test("successful mutations invalidate related reads while retaining reference data", async () => {
  let calls = 0;
  global.fetch = async () => Response.json({ calls: ++calls });
  await cachedFetch(`${api}/campaigns`, auth());
  await cachedFetch(`${api}/currencies`, auth());
  await cachedFetch(`${api}/campaigns/a`, {
    ...auth(),
    method: "PATCH",
    body: "{}",
  });
  await cachedFetch(`${api}/currencies`, auth());
  assert.equal(calls, 3);
  await cachedFetch(`${api}/campaigns`, auth());
  assert.equal(calls, 4);
});

test("a pre-mutation read cannot replace the next fresh result", async () => {
  let finish;
  global.fetch = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  const old = cachedFetch(`${api}/campaigns`, auth());
  const rejection = assert.rejects(old);
  await tick();
  await invalidateReadGroups(["campaigns"], false);
  finish(Response.json({ version: "old" }));
  await rejection;
  global.fetch = async () => Response.json({ version: "new" });
  assert.equal(
    (await (await cachedFetch(`${api}/campaigns`, auth())).json()).version,
    "new",
  );
});

test("never caches HTTP failures, and preserves native fetch error semantics", async () => {
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return Response.json({ error: "failed" }, { status: 500 });
  };
  assert.equal((await cachedFetch(`${api}/campaigns`, auth())).status, 500);
  assert.equal((await cachedFetch(`${api}/campaigns`, auth())).status, 500);
  assert.equal(calls, 2);
  global.fetch = async () => {
    throw new TypeError("network offline");
  };
  await assert.rejects(
    cachedFetch(`${api}/campaigns`, auth()),
    /network offline/,
  );
});

test("money, credentials, eligibility and attachments bypass caching", async () => {
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return Response.json({ current: true });
  };
  for (const path of [
    "/wallet",
    "/payments/a",
    "/payout-accounts/me",
    "/campaigns/a/eligibility",
    "/influencer/profile",
    "/auth/me",
    "/deliverables/a/assets/b",
  ]) {
    assert.equal(readPolicy(path), undefined);
    await cachedFetch(`${api}${path}`, auth());
    await cachedFetch(`${api}${path}`, auth());
  }
  assert.equal(calls, 14);
});

test("private form caches expire, exclude credentials/payment fields, and never persist on disk", () => {
  writeProfileCache(
    "influencer",
    JSON.stringify({
      userId: "alice",
      bio: "creator",
      paymentDetails: { bankAccount: "secret" },
      user: { accessToken: "secret", name: "Alice" },
    }),
  );
  assert.equal(JSON.parse(readProfileCache("influencer")).bio, "creator");
  assert.ok(!readProfileCache("influencer").includes("secret"));
  assert.equal(localStorage.getItem("zerify_influencer_profile_cache"), null);
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + 61_000;
    assert.equal(readProfileCache("influencer"), null);
  } finally {
    Date.now = realNow;
  }
  localStorage.setItem(
    "zerify_user",
    JSON.stringify({ id: "bob", role: "INFLUENCER" }),
  );
  assert.equal(readProfileCache("influencer"), null);
  writeProfileCache(
    "influencer",
    JSON.stringify({ userId: "alice", bio: "wrong account" }),
  );
  assert.equal(readProfileCache("influencer"), null);
});

test("expired credentials cannot reuse a previously cached private response", async () => {
  const token = `header.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 20 })).toString("base64url")}.signature`;
  localStorage.setItem("zerify_token", token);
  let calls = 0;
  global.fetch = async () => Response.json({ calls: ++calls });
  await cachedFetch(`${api}/campaigns`, auth());
  const now = Date.now;
  try {
    Date.now = () => now() + 30_000;
    await cachedFetch(`${api}/campaigns`, auth());
    await cachedFetch(`${api}/campaigns`, auth());
    assert.equal(calls, 3);
  } finally {
    Date.now = now;
  }
});

test("bounds browser query memory and avoids caching oversized results", async () => {
  global.fetch = async () => Response.json({ title: "campaign" });
  for (let page = 0; page < 160; page++)
    await cachedFetch(`${api}/campaigns?page=${page}`, auth());
  assert.ok(getQueryClient().getQueryCache().getAll().length <= 150);
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return Response.json({ value: "x".repeat(1_000_001) });
  };
  await cachedFetch(`${api}/campaigns?page=large`, auth());
  await cachedFetch(`${api}/campaigns?page=large`, auth());
  assert.equal(calls, 2);
});

test("recent message history is bounded and isolated by conversation and account", () => {
  const items = Array.from({ length: 80 }, (_, index) => ({
    id: String(index),
    conversationId: "a",
    sequenceNumber: index,
  }));
  writeMessageCache("a", items);
  assert.equal(readMessageCache("a").length, 50);
  writeMessageCache("b", items);
  assert.equal(readMessageCache("b").length, 0);
  localStorage.setItem("zerify_user", JSON.stringify({ id: "bob" }));
  assert.equal(readMessageCache("a").length, 0);
});

test("403 responses remain consumable and do not erase unrelated queries", async () => {
  global.fetch = async () => Response.json({ currencies: ["INR"] });
  await cachedFetch(`${api}/currencies`, auth());
  global.fetch = async () =>
    Response.json({ message: "Forbidden" }, { status: 403 });
  const response = await cachedFetch(`${api}/campaigns`, auth());
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { message: "Forbidden" });
  assert.ok(
    getQueryClient()
      .getQueryCache()
      .getAll()
      .some((query) => query.queryKey[2] === "reference"),
  );
});

test("editing display metadata does not rotate the account scope or abort a pending write", async () => {
  let finish;
  const scope = cacheSession().scope;
  global.fetch = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  const save = cachedFetch(`${api}/brand/company-info`, {
    ...auth(),
    method: "PUT",
  });
  localStorage.setItem(
    "zerify_user",
    JSON.stringify({ id: "alice", role: "BRAND", name: "Updated name" }),
  );
  finish(Response.json({ saved: true }));
  assert.equal((await save).status, 200);
  assert.equal(cacheSession().scope, scope);
});

test("Request abort signals are preserved", { timeout: 1000 }, async () => {
  const controller = new AbortController();
  global.fetch = async (_input, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(init.signal.reason), {
        once: true,
      });
    });
  const request = new Request(`${api}/wallet`, {
    signal: controller.signal,
    ...auth(),
  });
  const pending = cachedFetch(request);
  const rejected = assert.rejects(pending, { name: "AbortError" });
  controller.abort();
  await rejected;
});

test("explicit no-store never retains the API response", async () => {
  global.fetch = async () => Response.json({ current: true });
  await cachedFetch(`${api}/campaigns`, { ...auth(), cache: "no-store" });
  assert.equal(getQueryClient().getQueryCache().getAll().length, 0);
});

test("invalidation still reaches other views if an active query observer throws", async () => {
  const client = getQueryClient();
  const original = client.invalidateQueries;
  let notified = false;
  const listener = () => {
    notified = true;
  };
  window.addEventListener("zerify_read_cache_update", listener);
  client.invalidateQueries = async () => {
    throw new Error("observer unavailable");
  };
  try {
    await invalidateReadGroups(["campaigns"], false);
    assert.equal(notified, true);
  } finally {
    client.invalidateQueries = original;
    window.removeEventListener("zerify_read_cache_update", listener);
  }
});

test("a slow profile body cannot repopulate form caches after a profile mutation", async () => {
  let stream;
  global.fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          stream = controller;
        },
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  const pending = cachedFetch(`${api}/brand/profile`, auth());
  const rejected = assert.rejects(pending, { name: "AbortError" });
  await tick();
  await invalidateReadGroups(["profiles"], false);
  stream.enqueue(new TextEncoder().encode('{"companyName":"old"}'));
  stream.close();
  await rejected;
});

test("aborted callers cannot receive a fresh cached result", async () => {
  global.fetch = async () => Response.json({ title: "cached" });
  await cachedFetch(`${api}/campaigns`, auth());
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    cachedFetch(`${api}/campaigns`, { ...auth(), signal: controller.signal }),
    { name: "AbortError" },
  );
});

test("message cache copies cannot mutate each other and empty history removes old entries", () => {
  writeMessageCache("conversation", [
    { id: "a", conversationId: "conversation", content: "original" },
  ]);
  const first = readMessageCache("conversation");
  first[0].content = "changed";
  assert.equal(readMessageCache("conversation")[0].content, "original");
  writeMessageCache("conversation", []);
  assert.deepEqual(readMessageCache("conversation"), []);
});

test("social form caches reject another account’s records", () => {
  writeProfileCache(
    "social",
    JSON.stringify([{ userId: "bob", platform: "YOUTUBE" }]),
  );
  assert.equal(readProfileCache("social"), null);
});

test("uses distinct private cache entries when the browser session cookie changes", async () => {
  const previousApi = process.env.NEXT_PUBLIC_API_URL;
  const previousDocument = global.document;
  process.env.NEXT_PUBLIC_API_URL = "/api/backend";
  global.document = { cookie: "zerify_session_scope=11111111-1111-1111-1111-111111111111" };
  let calls = 0;
  global.fetch = async () => Response.json({ calls: ++calls });
  try {
    const path = "/api/backend/campaigns";
    assert.deepEqual(await (await cachedFetch(path)).json(), { calls: 1 });
    assert.deepEqual(await (await cachedFetch(path)).json(), { calls: 1 });
    global.document.cookie = "zerify_session_scope=22222222-2222-2222-2222-222222222222";
    assert.deepEqual(await (await cachedFetch(path)).json(), { calls: 2 });
  } finally {
    if (previousApi === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = previousApi;
    global.document = previousDocument;
  }
});
