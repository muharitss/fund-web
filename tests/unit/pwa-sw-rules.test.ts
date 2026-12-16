import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { buildContentSecurityPolicy } from "@/lib/security/headers";

type SwHandler = (event: unknown) => void;

function loadServiceWorkerHarness() {
  const swPath = path.resolve(process.cwd(), "public/sw.js");
  const swSource = fs.readFileSync(swPath, "utf8");
  const listeners = new Map<string, SwHandler>();
  const cacheStore = new Map<string, Map<string, Response>>();
  const fetchCalls: Array<{ url: string; cacheMode?: string }> = [];

  function getOrCreateBucket(name: string) {
    let bucket = cacheStore.get(name);
    if (!bucket) {
      bucket = new Map();
      cacheStore.set(name, bucket);
    }
    return bucket;
  }

  let fetchBehavior: (url: string, init?: RequestInit) => Promise<Response> =
    async (url) =>
      new Response(`ok:${url}`, {
        status: 200,
        headers: { "Cache-Control": "public, max-age=31536000" },
      });

  const cachesMock = {
    open: async (name: string) => {
      const bucket = getOrCreateBucket(name);
      return {
        addAll: async (urls: string[]) => {
          for (const url of urls) {
            bucket.set(url, new Response(`precached:${url}`, { status: 200 }));
          }
        },
        put: async (req: { url: string } | string, res: Response) => {
          const key = typeof req === "string" ? req : req.url;
          const pathname = key.startsWith("http") ? new URL(key).pathname : key;
          bucket.set(pathname, res);
        },
      };
    },
    match: async (req: { url: string } | string) => {
      const key = typeof req === "string" ? req : req.url;
      const pathname = key.startsWith("http") ? new URL(key).pathname : key;
      for (const bucket of cacheStore.values()) {
        const hit = bucket.get(pathname);
        if (hit) return hit.clone();
      }
      return undefined;
    },
    keys: async () => Array.from(cacheStore.keys()),
    delete: async (key: string) => cacheStore.delete(key),
  };

  const selfMock = {
    location: { origin: "https://fundzakat.example.org" },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    addEventListener: (type: string, handler: SwHandler) => {
      listeners.set(type, handler);
    },
  };

  const context = vm.createContext({
    self: selfMock,
    caches: cachesMock,
    URL,
    Response,
    Promise,
    fetch: async (req: { url: string; cache?: string }, init?: RequestInit) => {
      const url = typeof req === "string" ? req : req.url;
      fetchCalls.push({ url, cacheMode: init?.cache ?? req.cache });
      return fetchBehavior(url, init);
    },
  });

  vm.runInContext(swSource, context);

  return {
    context,
    listeners,
    cacheStore,
    fetchCalls,
    setFetchBehavior: (
      fn: (url: string, init?: RequestInit) => Promise<Response>,
    ) => {
      fetchBehavior = fn;
    },
    isNetworkOnlyPath: context.isNetworkOnlyPath as (pathname: string) => boolean,
    isCacheableStaticPath: context.isCacheableStaticPath as (
      pathname: string,
    ) => boolean,
  };
}

async function dispatchFetch(
  handler: SwHandler,
  url: string,
  options: { method?: string; mode?: string } = {},
) {
  let responded: Promise<Response | undefined> | undefined;
  const pending: Array<Promise<unknown>> = [];
  handler({
    request: {
      url,
      method: options.method ?? "GET",
      mode: options.mode ?? "cors",
    },
    respondWith: (promise: Promise<Response | undefined>) => {
      responded = promise;
    },
    waitUntil: (promise: Promise<unknown>) => {
      pending.push(promise);
    },
  });
  const response = responded ? await responded : undefined;
  await Promise.all(pending);
  return { intercepted: Boolean(responded), response };
}

describe("PWA manifest, CSP headers, and Service Worker safety rules", () => {
  it("provides a valid Web App Manifest and existing icon files", () => {
    const m = manifest();
    expect(m.name).toBe("Fund & Zakat");
    expect(m.short_name).toBe("FundZakat");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toBe("#059669");
    expect(m.background_color).toBe("#f8fafc");

    const icons = m.icons ?? [];
    const has192 = icons.some(
      (i) => i.sizes === "192x192" && i.type === "image/png",
    );
    const has512 = icons.some(
      (i) => i.sizes === "512x512" && i.type === "image/png",
    );
    const hasMaskable = icons.some(
      (i) => i.purpose === "maskable" && i.type === "image/png",
    );
    expect(has192).toBe(true);
    expect(has512).toBe(true);
    expect(hasMaskable).toBe(true);

    for (const icon of icons) {
      const filePath = path.resolve(process.cwd(), "public", icon.src.replace(/^\//, ""));
      expect(fs.existsSync(filePath)).toBe(true);
    }
    expect(
      fs.existsSync(path.resolve(process.cwd(), "public/icons/apple-touch-icon.png")),
    ).toBe(true);
  });

  it("includes worker-src 'self' and manifest-src 'self' in CSP", () => {
    for (const isProd of [false, true]) {
      const csp = buildContentSecurityPolicy(isProd);
      expect(csp).toContain("worker-src 'self'");
      expect(csp).toContain("manifest-src 'self'");
    }
  });

  it("enforces strictly network-only for API, auth, account, organizer, admin, and payment routes", async () => {
    const sw = loadServiceWorkerHarness();

    const sensitivePaths = [
      "/api/donations",
      "/api/auth/session",
      "/api/account/export-data",
      "/akun",
      "/akun/profil",
      "/organizer/program",
      "/admin/users",
      "/donasi/prog-1",
      "/zakat/status/ZKT-1",
      "/masuk",
      "/daftar",
      "/lupa-password",
      "/reset-password",
    ];

    for (const p of sensitivePaths) {
      expect(sw.isNetworkOnlyPath(p)).toBe(true);
      expect(sw.isCacheableStaticPath(p)).toBe(false);
    }

    const fetchHandler = sw.listeners.get("fetch");
    expect(fetchHandler).toBeDefined();

    // API & non-navigate sensitive requests are not intercepted / never cached
    const apiResult = await dispatchFetch(
      fetchHandler!,
      "https://fundzakat.example.org/api/donations",
    );
    expect(apiResult.intercepted).toBe(false);

    // Navigate to sensitive route uses cache: no-store and never stores in cache
    const navResult = await dispatchFetch(
      fetchHandler!,
      "https://fundzakat.example.org/akun/profil",
      { mode: "navigate" },
    );
    expect(navResult.intercepted).toBe(true);
    expect(sw.fetchCalls.at(-1)?.cacheMode).toBe("no-store");
    expect(await sw.context.caches.match("/akun/profil")).toBeUndefined();
  });

  it("caches only static Next/icon assets and falls back to /offline on failed navigation", async () => {
    const sw = loadServiceWorkerHarness();
    const installHandler = sw.listeners.get("install");
    const fetchHandler = sw.listeners.get("fetch");
    expect(installHandler).toBeDefined();
    expect(fetchHandler).toBeDefined();

    const installPromises: Array<Promise<unknown>> = [];
    installHandler!({
      waitUntil: (p: Promise<unknown>) => installPromises.push(p),
    });
    await Promise.all(installPromises);

    // Static asset gets cached on basic 200 response
    sw.setFetchBehavior(async () => {
      const res = new Response("static-js", {
        status: 200,
        headers: { "Cache-Control": "public, max-age=31536000" },
      });
      Object.defineProperty(res, "type", { value: "basic" });
      return res;
    });

    const staticRes = await dispatchFetch(
      fetchHandler!,
      "https://fundzakat.example.org/_next/static/chunks/app.js",
    );
    expect(staticRes.intercepted).toBe(true);
    expect(await staticRes.response?.text()).toBe("static-js");
    expect(
      await sw.context.caches.match("/_next/static/chunks/app.js"),
    ).toBeDefined();

    // Public HTML navigation is NOT cached, and falls back to /offline when offline
    const publicOk = await dispatchFetch(
      fetchHandler!,
      "https://fundzakat.example.org/program",
      { mode: "navigate" },
    );
    expect(publicOk.intercepted).toBe(true);
    expect(await sw.context.caches.match("/program")).toBeUndefined();

    sw.setFetchBehavior(async () => {
      throw new Error("Network offline");
    });
    const offlineFallback = await dispatchFetch(
      fetchHandler!,
      "https://fundzakat.example.org/program",
      { mode: "navigate" },
    );
    expect(offlineFallback.intercepted).toBe(true);
    expect(await offlineFallback.response?.text()).toBe("precached:/offline");
  });
});
