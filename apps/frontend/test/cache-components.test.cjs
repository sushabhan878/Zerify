const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { create, act } = require("react-test-renderer");
const { timeoutManager } = require("@tanstack/react-query");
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

for (const extension of [".ts", ".tsx"])
  require.extensions[extension] = (module, filename) =>
    module._compile(
      ts.transpileModule(fs.readFileSync(filename, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
        fileName: filename,
      }).outputText,
      filename,
    );
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
  return originalResolve.call(
    this,
    request.startsWith("@/")
      ? path.resolve(__dirname, "../src", request.slice(2))
      : request,
    ...args,
  );
};
const originalLoad = Module._load;
let dashboard, settingsProps, companyProps;
Module._load = function (request, ...args) {
  if (request === "next/navigation")
    return { useRouter: () => ({ push() {} }) };
  if (request === "@/context/DashboardContext")
    return { useDashboard: () => dashboard };
  if (request === "framer-motion")
    return {
      motion: new Proxy({}, { get: (_target, tag) => tag }),
      AnimatePresence: ({ children }) => children,
    };
  if (
    request === "@/components/dashboard/brand-views/BrandSettingsSection" ||
    request === "@/components/dashboard/influencer-views/SettingsSection"
  )
    return (props) => {
      settingsProps = props;
      return React.createElement("settings");
    };
  if (request.includes("brand-settings/BrandCompanyInfoTab"))
    return (props) => {
      companyProps = props;
      return React.createElement("company", {
        website: props.initialData?.website,
      });
    };
  if (
    request.includes("brand-settings/") ||
    request.includes("gst-verification/GstVerificationManager") ||
    request.includes("subcomponents/ProfileCompletionBanner")
  )
    return () => null;
  return originalLoad.call(this, request, ...args);
};

const {
  QueryProvider,
} = require("../src/components/providers/QueryProvider.tsx");
const { useApiQuery } = require("../src/hooks/useApiQuery.ts");
const { cachedFetch } = require("../src/lib/cached-fetch.ts");
const { apiRequest } = require("../src/services/api.ts");
const { useReconnectEffect } = require("../src/hooks/useReconnectEffect.ts");
const {
  cacheSession,
  getQueryClient,
  resetReadCache,
} = require("../src/lib/query-cache.ts");
const BrandSettings =
  require("../src/components/dashboard/brand-views/BrandSettingsSection.tsx").default;
const SettingsPage = require("../src/app/dashboard/settings/page.tsx").default;
const originalFetch = global.fetch;
const roots = [];
const flush = () =>
  new Promise((resolve) =>
    setTimeout(() => Promise.resolve().then(resolve), 15),
  );
const settleUntil = async (predicate, attempts = 25) => {
  for (let i = 0; i < attempts; i++) {
    if (predicate()) return;
    await act(async () => {
      await flush();
    });
  }
};

beforeEach(() => {
  global.window = Object.assign(new EventTarget(), {
    location: { origin: "http://localhost:3000" },
  });
  const values = new Map([
    ["zerify_token", "alice-token"],
    ["zerify_user", JSON.stringify({ id: "alice", role: "BRAND" })],
  ]);
  global.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  dashboard = {
    userRole: "BRAND",
    userName: "Alice",
    brandProfile: { id: "brand", companyName: "Summary" },
    influencerProfile: { id: "creator" },
    completionPercentage: 70,
  };
  settingsProps = companyProps = undefined;
  cacheSession();
  resetReadCache();
});
afterEach(async () => {
  await act(async () => {
    roots.splice(0).forEach((root) => root.unmount());
    await flush();
  });
  getQueryClient().clear();
  global.fetch = originalFetch;
});

function Overview() {
  const query = useApiQuery("/brand/analytics/overview");
  return React.createElement("overview", {
    status: query.status,
    owner: query.data?.owner,
  });
}

test("the provider does not remount or cancel its initial observed query", async () => {
  let calls = 0,
    aborted = 0,
    finish;
  global.fetch = (_input, init) =>
    new Promise((resolve, reject) => {
      calls++;
      finish = resolve;
      init.signal.addEventListener(
        "abort",
        () => {
          aborted++;
          reject(init.signal.reason);
        },
        { once: true },
      );
    });
  let root;
  await act(async () => {
    root = create(
      React.createElement(QueryProvider, null, React.createElement(Overview)),
    );
    roots.push(root);
    await flush();
  });
  assert.equal(calls, 1);
  assert.equal(aborted, 0);
  await act(async () => {
    finish(Response.json({ owner: "alice" }));
    await flush();
  });
  await settleUntil(
    () => root.root.findByType("overview").props.owner === "alice",
  );
  assert.equal(root.root.findByType("overview").props.owner, "alice");
});

test("an unchanged authentication event preserves drafts and active queries", async () => {
  let mounts = 0;
  function Draft() {
    const [value, setValue] = React.useState("");
    React.useEffect(() => {
      mounts++;
    }, []);
    return React.createElement("draft", { value, setValue });
  }
  let root;
  await act(async () => {
    root = create(
      React.createElement(QueryProvider, null, React.createElement(Draft)),
    );
    roots.push(root);
  });
  await act(async () => {
    root.root.findByType("draft").props.setValue("unsaved edits");
  });
  await act(async () => {
    window.dispatchEvent(new Event("zerify_auth_change"));
  });
  assert.equal(root.root.findByType("draft").props.value, "unsaved edits");
  assert.equal(mounts, 1);
});

test("account changes remount private views and display only the new account result", async () => {
  global.fetch = async (_input, init) =>
    Response.json({
      owner: new Headers(init.headers).get("Authorization").includes("bob")
        ? "bob"
        : "alice",
    });
  let root;
  await act(async () => {
    root = create(
      React.createElement(QueryProvider, null, React.createElement(Overview)),
    );
    roots.push(root);
    await flush();
  });
  await act(async () => {
    localStorage.setItem("zerify_token", "bob-token");
    localStorage.setItem(
      "zerify_user",
      JSON.stringify({ id: "bob", role: "BRAND" }),
    );
    window.dispatchEvent(new Event("zerify_auth_change"));
    await flush();
  });
  await settleUntil(
    () => root.root.findByType("overview").props.owner === "bob",
  );
  assert.equal(root.root.findByType("overview").props.owner, "bob");
});

test("the settings route never passes a cached display summary as full form data", async () => {
  for (const userRole of ["BRAND", "INFLUENCER"]) {
    dashboard.userRole = userRole;
    await act(async () => {
      roots.push(create(React.createElement(SettingsPage)));
    });
    assert.equal(settingsProps.initialData, undefined);
  }
});

test("a later display summary cannot overwrite full brand settings", async () => {
  const summary = {
    id: "brand",
    companyName: "Summary",
    completionPercentage: 70,
  };
  global.fetch = async (input) =>
    Response.json(
      String(input).includes("/brand/profile")
        ? {
            ...summary,
            userId: "alice",
            user: { id: "alice" },
            website: "https://brand.example",
            products: [],
          }
        : {},
    );
  let root;
  await act(async () => {
    root = create(React.createElement(BrandSettings, { initialData: summary }));
    roots.push(root);
    await flush();
  });
  assert.equal(companyProps.initialData.website, "https://brand.example");
  await act(async () => {
    root.update(
      React.createElement(BrandSettings, {
        initialData: { ...summary, completionPercentage: 80 },
      }),
    );
  });
  assert.equal(companyProps.initialData.website, "https://brand.example");
});

test("message changes do not trigger reconnect refresh; a reconnect uses the latest state", async () => {
  const reconciled = [];
  function Connection({ status, sequence }) {
    useReconnectEffect(status, () => reconciled.push(sequence));
    return null;
  }
  let root;
  await act(async () => {
    root = create(
      React.createElement(Connection, { status: "CONNECTED", sequence: 1 }),
    );
    roots.push(root);
  });
  for (const sequence of [2, 3, 4])
    await act(async () => {
      root.update(
        React.createElement(Connection, { status: "CONNECTED", sequence }),
      );
    });
  assert.deepEqual(reconciled, []);
  await act(async () => {
    root.update(
      React.createElement(Connection, { status: "RECONNECTING", sequence: 5 }),
    );
  });
  await act(async () => {
    root.update(
      React.createElement(Connection, { status: "CONNECTED", sequence: 6 }),
    );
  });
  assert.deepEqual(reconciled, [6]);
});

test("a successful mutation refreshes a mounted observed view", async () => {
  let owner = "original";
  global.fetch = async (_input, init) => {
    if (init.method === "PATCH") {
      owner = "updated";
      return Response.json({ saved: true });
    }
    return Response.json({ owner });
  };
  let root;
  await act(async () => {
    root = create(
      React.createElement(QueryProvider, null, React.createElement(Overview)),
    );
    roots.push(root);
    await flush();
  });
  assert.equal(root.root.findByType("overview").props.owner, "original");
  await act(async () => {
    await cachedFetch("http://localhost:4000/api/v1/campaigns/first", {
      method: "PATCH",
      headers: { Authorization: "Bearer alice-token" },
    });
    await flush();
  });
  assert.equal(root.root.findByType("overview").props.owner, "updated");
});

test("a forbidden observed query reports an error instead of remaining cancelled", async () => {
  global.fetch = async () =>
    Response.json({ message: "Forbidden" }, { status: 403 });
  let root;
  await act(async () => {
    root = create(
      React.createElement(QueryProvider, null, React.createElement(Overview)),
    );
    roots.push(root);
    await flush();
  });
  assert.equal(root.root.findByType("overview").props.status, "error");
});

test("failed settings reads show Retry and never expose an empty editable form", async () => {
  global.fetch = async () =>
    Response.json({ message: "unavailable" }, { status: 503 });
  let root;
  await act(async () => {
    root = create(React.createElement(BrandSettings));
    roots.push(root);
    await flush();
  });
  assert.equal(root.root.findAllByType("company").length, 0);
  assert.equal(root.root.findAllByProps({ role: "alert" }).length, 1);
  global.fetch = async () =>
    Response.json({
      id: "brand",
      userId: "alice",
      user: { id: "alice" },
      website: "https://recovered.example",
    });
  await act(async () => {
    root.root.findByType("button").props.onClick();
    await flush();
  });
  assert.equal(
    root.root.findByType("company").props.website,
    "https://recovered.example",
  );
});

test("API headers support Headers objects and never leak the session token to another origin", async () => {
  const calls = [];
  global.fetch = async (input, init) => {
    calls.push({ url: String(input), headers: new Headers(init.headers) });
    return Response.json({ ok: true });
  };
  await apiRequest("/brand/analytics/overview", {
    headers: new Headers({ "X-Request-Source": "settings" }),
  });
  assert.equal(calls[0].headers.get("X-Request-Source"), "settings");
  assert.equal(calls[0].headers.get("Authorization"), "Bearer alice-token");
  await apiRequest("https://media.example/preview", {
    headers: [["Accept", "application/json"]],
  });
  assert.equal(calls[1].headers.get("Authorization"), null);
});

test("an explicit credential is preserved and cannot share the session response cache", async () => {
  let authorization;
  global.fetch = async (_input, init) => {
    authorization = new Headers(init.headers).get("Authorization");
    return Response.json({ ok: true });
  };
  await apiRequest("/campaigns", {
    headers: { authorization: "Bearer another-credential" },
  });
  assert.equal(authorization, "Bearer another-credential");
  assert.equal(getQueryClient().getQueryCache().getAll().length, 0);
});
