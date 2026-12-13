import { describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({
  default: () => ({
    auth: (handler: unknown) => handler,
  }),
}));

import { evaluateMiddleware } from "@/middleware";

function makeReq(
  path: string,
  options: {
    method?: string;
    user?: { id?: string; role?: string } | null;
    search?: string;
  } = {},
) {
  return {
    method: options.method ?? "GET",
    nextUrl: {
      pathname: path,
      search: options.search ?? "",
      origin: "https://fundzakat.example.org",
    },
    auth: options.user === undefined ? null : { user: options.user ?? undefined },
  };
}

function isPassThrough(res: Response): boolean {
  return res.headers.get("x-middleware-next") === "1";
}

describe("middleware path and role rules", () => {
  it("blocks /dev routes only in production", () => {
    expect(evaluateMiddleware(makeReq("/dev"), true).status).toBe(404);
    expect(evaluateMiddleware(makeReq("/dev/ui"), true).status).toBe(404);
    expect(isPassThrough(evaluateMiddleware(makeReq("/dev/ui"), false))).toBe(true);
  });

  it("allows authenticated ORGANIZER and ADMIN on GET /api/admin/withdrawals/:id/proof but blocks POST for non-admin", () => {
    expect(
      evaluateMiddleware(makeReq("/api/admin/withdrawals/wd_1/proof", { method: "GET" }))
        .status,
    ).toBe(401);

    expect(
      isPassThrough(
        evaluateMiddleware(
          makeReq("/api/admin/withdrawals/wd_1/proof", {
            method: "GET",
            user: { id: "org_1", role: "ORGANIZER" },
          }),
        ),
      ),
    ).toBe(true);

    expect(
      isPassThrough(
        evaluateMiddleware(
          makeReq("/api/admin/withdrawals/wd_1/proof", {
            method: "GET",
            user: { id: "adm_1", role: "ADMIN" },
          }),
        ),
      ),
    ).toBe(true);

    expect(
      evaluateMiddleware(
        makeReq("/api/admin/withdrawals/wd_1/proof", {
          method: "POST",
          user: { id: "org_1", role: "ORGANIZER" },
        }),
      ).status,
    ).toBe(403);

    expect(
      isPassThrough(
        evaluateMiddleware(
          makeReq("/api/admin/withdrawals/wd_1/proof", {
            method: "POST",
            user: { id: "adm_1", role: "ADMIN" },
          }),
        ),
      ),
    ).toBe(true);
  });

  it("enforces auth and ADMIN role on /api/admin/* endpoints", () => {
    expect(evaluateMiddleware(makeReq("/api/admin/reconcile", { method: "POST" })).status).toBe(
      401,
    );

    for (const role of ["USER", "ORGANIZER", "FUNDRAISER"]) {
      expect(
        evaluateMiddleware(
          makeReq("/api/admin/reconcile", {
            method: "POST",
            user: { id: `u_${role}`, role },
          }),
        ).status,
      ).toBe(403);
    }

    expect(
      isPassThrough(
        evaluateMiddleware(
          makeReq("/api/admin/reconcile", {
            method: "POST",
            user: { id: "adm_1", role: "ADMIN" },
          }),
        ),
      ),
    ).toBe(true);
  });

  it("protects /admin, /organizer, and /akun/* pages appropriately", () => {
    for (const path of ["/admin", "/admin/donasi", "/organizer", "/akun/profil"]) {
      const res = evaluateMiddleware(makeReq(path, { search: "?tab=1" }));
      expect(res.status).toBe(307);
      const location = res.headers.get("location") ?? "";
      expect(location).toContain("/masuk");
      expect(location).toContain(encodeURIComponent(`${path}?tab=1`));
    }

    expect(
      evaluateMiddleware(
        makeReq("/admin/donasi", { user: { id: "u1", role: "USER" } }),
      ).status,
    ).toBe(403);

    expect(
      isPassThrough(
        evaluateMiddleware(
          makeReq("/admin/donasi", { user: { id: "adm_1", role: "ADMIN" } }),
        ),
      ),
    ).toBe(true);

    expect(
      isPassThrough(
        evaluateMiddleware(
          makeReq("/organizer", { user: { id: "u1", role: "USER" } }),
        ),
      ),
    ).toBe(true);

    expect(
      isPassThrough(
        evaluateMiddleware(
          makeReq("/akun/profil", { user: { id: "u1", role: "USER" } }),
        ),
      ),
    ).toBe(true);
  });
});
