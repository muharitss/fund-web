import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

describe("health & readiness endpoints", () => {
  it("GET /api/health returns 200 without leaking version or config", async () => {
    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const body = (await response.json()) as Record<string, unknown>;
    expect(body.status).toBe("ok");
    expect(typeof body.timestamp).toBe("string");
    expect(body).not.toHaveProperty("version");
    expect(body).not.toHaveProperty("env");
  });

  it("GET /api/health/ready checks database and optional bearer/header token", async () => {
    const { handleHealthReady } = await import("@/lib/monitoring/health");

    const readyRes = await handleHealthReady(
      new Request("https://example.org/api/health/ready"),
      {
        expectedToken: "",
        checkDatabase: async () => undefined,
      },
    );
    expect(readyRes.status).toBe(200);
    expect(await readyRes.json()).toMatchObject({
      status: "ready",
      database: "ok",
    });

    const unauthRes = await handleHealthReady(
      new Request("https://example.org/api/health/ready"),
      {
        expectedToken: "secret-health-token",
        checkDatabase: async () => undefined,
      },
    );
    expect(unauthRes.status).toBe(401);

    const authHeaderRes = await handleHealthReady(
      new Request("https://example.org/api/health/ready", {
        headers: { Authorization: "Bearer secret-health-token" },
      }),
      {
        expectedToken: "secret-health-token",
        checkDatabase: async () => undefined,
      },
    );
    expect(authHeaderRes.status).toBe(200);

    const downRes = await handleHealthReady(
      new Request("https://example.org/api/health/ready", {
        headers: { "x-health-token": "secret-health-token" },
      }),
      {
        expectedToken: "secret-health-token",
        checkDatabase: async () => {
          throw new Error("Connection refused postgres://secret-host");
        },
      },
    );
    expect(downRes.status).toBe(503);
    const downBody = (await downRes.json()) as Record<string, unknown>;
    expect(downBody).toMatchObject({
      status: "not_ready",
      database: "error",
    });
    expect(JSON.stringify(downBody)).not.toContain("secret-host");
  });
});
