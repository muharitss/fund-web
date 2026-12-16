import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireRole,
  mockIsCloudinaryConfigured,
  mockUploadImageToCloudinary,
  MockUnauthorizedError,
  MockForbiddenError,
} = vi.hoisted(() => {
  class UnauthorizedError extends Error {
    readonly statusCode = 401;
    constructor(message = "Autentikasi diperlukan") {
      super(message);
      this.name = "UnauthorizedError";
    }
  }
  class ForbiddenError extends Error {
    readonly statusCode = 403;
    constructor(message = "Anda tidak memiliki akses ke sumber daya ini") {
      super(message);
      this.name = "ForbiddenError";
    }
  }
  return {
    mockRequireRole: vi.fn(),
    mockIsCloudinaryConfigured: vi.fn(),
    mockUploadImageToCloudinary: vi.fn(),
    MockUnauthorizedError: UnauthorizedError,
    MockForbiddenError: ForbiddenError,
  };
});

vi.mock("@/lib/auth/guards", () => ({
  UnauthorizedError: MockUnauthorizedError,
  ForbiddenError: MockForbiddenError,
  requireRole: mockRequireRole,
  requireAdminPermission: mockRequireRole,
}));

vi.mock("@/lib/cloudinary/upload", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cloudinary/upload")>();
  return {
    ...actual,
    isCloudinaryConfigured: mockIsCloudinaryConfigured,
    uploadImageToCloudinary: mockUploadImageToCloudinary,
  };
});

import { POST } from "@/app/api/admin/articles/upload-cover/route";

function makeJpegFile(name = "cover.jpg", type = "image/jpeg"): File {
  const bytes = new Uint8Array(32);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xe0;
  return new File([bytes], name, { type });
}

describe("POST /api/admin/articles/upload-cover", () => {
  beforeEach(() => {
    mockRequireRole.mockReset();
    mockIsCloudinaryConfigured.mockReset();
    mockUploadImageToCloudinary.mockReset();
  });

  it("returns 401 when unauthenticated and 403 when non-admin", async () => {
    mockRequireRole.mockRejectedValueOnce(new MockUnauthorizedError());
    const unauthRes = await POST(
      new Request("http://localhost/api/admin/articles/upload-cover", { method: "POST" }),
    );
    expect(unauthRes.status).toBe(401);

    mockRequireRole.mockRejectedValueOnce(new MockForbiddenError());
    const forbidRes = await POST(
      new Request("http://localhost/api/admin/articles/upload-cover", { method: "POST" }),
    );
    expect(forbidRes.status).toBe(403);
  });

  it("returns 503 when Cloudinary is not configured", async () => {
    mockRequireRole.mockResolvedValueOnce({ id: "admin-1", role: Role.ADMIN });
    mockIsCloudinaryConfigured.mockReturnValueOnce(false);

    const res = await POST(
      new Request("http://localhost/api/admin/articles/upload-cover", { method: "POST" }),
    );
    expect(res.status).toBe(503);
  });

  it("returns 400 for invalid file bytes and 200 for valid JPEG cover", async () => {
    mockRequireRole.mockResolvedValue({ id: "admin-1", role: Role.ADMIN });
    mockIsCloudinaryConfigured.mockReturnValue(true);

    const badFd = new FormData();
    badFd.append("file", new File([new Uint8Array(24)], "fake.jpg", { type: "image/jpeg" }));
    const badRes = await POST(
      new Request("http://localhost/api/admin/articles/upload-cover", {
        method: "POST",
        body: badFd,
      }),
    );
    expect(badRes.status).toBe(400);

    mockUploadImageToCloudinary.mockResolvedValueOnce({
      secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/fund-zakat/articles/cover.jpg",
      publicId: "fund-zakat/articles/cover",
    });
    const goodFd = new FormData();
    goodFd.append("file", makeJpegFile());
    const goodRes = await POST(
      new Request("http://localhost/api/admin/articles/upload-cover", {
        method: "POST",
        body: goodFd,
      }),
    );
    expect(goodRes.status).toBe(200);
    await expect(goodRes.json()).resolves.toEqual({
      secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/fund-zakat/articles/cover.jpg",
      publicId: "fund-zakat/articles/cover",
    });
  });
});
