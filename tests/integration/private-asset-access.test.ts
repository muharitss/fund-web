import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLOUDINARY_FOLDERS,
  isPrivateCloudinaryAsset,
} from "@/lib/cloudinary/folders";
import {
  assertNotPrivatePublicUrl,
  buildCloudinaryRemotePatterns,
  buildOptimizedCloudinaryUrl,
  snapCloudinaryWidth,
} from "@/lib/cloudinary/transform";
import { generateSignedPrivateDocumentUrl } from "@/lib/cloudinary/upload";

const mockAuthState = vi.hoisted(() => ({
  user: null as { id: string; role: Role } | null,
  withdrawal: {
    id: "wd_1",
    organizerId: "org_1",
    proofStorageKey: "fund-zakat/private/withdrawal-proofs/proof_1",
    proofResourceType: "image",
    organizer: { userId: "org_owner_1" },
  } as {
    id: string;
    organizerId?: string;
    proofStorageKey: string | null;
    proofResourceType: string | null;
    organizer: { userId: string };
  } | null,
  auditCalls: [] as Array<{ actorId: string; entityId: string }>,
}));

vi.mock("@/lib/auth/guards", () => {
  class UnauthorizedError extends Error {
    constructor(message = "Autentikasi diperlukan") {
      super(message);
      this.name = "UnauthorizedError";
    }
  }
  class ForbiddenError extends Error {
    constructor(message = "Akses ditolak") {
      super(message);
      this.name = "ForbiddenError";
    }
  }
  return {
    UnauthorizedError,
    ForbiddenError,
    requireUser: async () => {
      if (!mockAuthState.user) {
        throw new UnauthorizedError();
      }
      return mockAuthState.user;
    },
    requireRole: async (role: Role) => {
      if (!mockAuthState.user) {
        throw new UnauthorizedError();
      }
      if (mockAuthState.user.role !== role) {
        throw new ForbiddenError();
      }
      return mockAuthState.user;
    },
    requireAdminPermission: async () => {
      if (!mockAuthState.user) {
        throw new UnauthorizedError();
      }
      if (mockAuthState.user.role !== Role.ADMIN) {
        throw new ForbiddenError();
      }
      return mockAuthState.user;
    },
  };
});

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: async () => null,
    },
    withdrawal: {
      findUnique: async () => mockAuthState.withdrawal,
    },
  },
}));

vi.mock("@/features/audit/services/write-audit-log", () => ({
  writeAuditLog: async (
    _tx: unknown,
    input: { actorId?: string; entityId: string },
  ) => {
    mockAuthState.auditCalls.push({
      actorId: input.actorId ?? "unknown",
      entityId: input.entityId,
    });
  },
}));

vi.mock("@/lib/cloudinary/upload", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/cloudinary/upload")
  >("@/lib/cloudinary/upload");
  return {
    ...actual,
    isCloudinaryConfigured: () => true,
    generateSignedPrivateDocumentUrl: (input: {
      publicId: string;
      resourceType: "image" | "raw";
      expiresInSeconds?: number;
    }) =>
      actual.generateSignedPrivateDocumentUrl(input, {
        config: {
          cloudName: "demo-cloud",
          apiKey: "123456",
          apiSecret: "secret-key",
        },
        nowSeconds: () => 1700000000,
      }),
  };
});

describe("Cloudinary asset config & private access", () => {
  beforeEach(() => {
    mockAuthState.user = null;
    if (mockAuthState.withdrawal) {
      mockAuthState.withdrawal.proofResourceType = "image";
    }
    mockAuthState.auditCalls.length = 0;
  });

  it("separates public vs private folders and blocks public URLs for private assets", () => {
    expect(CLOUDINARY_FOLDERS.privateVerification).toContain("/private/");
    expect(CLOUDINARY_FOLDERS.privateWithdrawalProofs).toContain("/private/");
    expect(isPrivateCloudinaryAsset(`${CLOUDINARY_FOLDERS.privateVerification}/org_1/ktp`)).toBe(true);
    expect(isPrivateCloudinaryAsset(`${CLOUDINARY_FOLDERS.programs}/org_1/cover`)).toBe(false);

    expect(() =>
      assertNotPrivatePublicUrl(`${CLOUDINARY_FOLDERS.privateWithdrawalProofs}/abc`),
    ).toThrow(/privat/i);

    const safeFromPrivate = buildOptimizedCloudinaryUrl(
      "https://res.cloudinary.com/demo-cloud/image/upload/v1/fund-zakat/private/verification/ktp.jpg",
    );
    expect(safeFromPrivate).toBe("/images/placeholder-cover.svg");
  });

  it("applies snapped width with f_auto,q_auto and restricts remotePatterns to account cloudName", () => {
    expect(snapCloudinaryWidth(350)).toBe(480);
    expect(snapCloudinaryWidth(9999)).toBe(1200);

    const optimized = buildOptimizedCloudinaryUrl(
      "https://res.cloudinary.com/demo-cloud/image/upload/v123/fund-zakat/programs/cover.jpg",
      { width: 350 },
    );
    expect(optimized).toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,c_limit,w_480/v123/fund-zakat/programs/cover.jpg",
    );

    const patterns = buildCloudinaryRemotePatterns("demo-cloud");
    expect(patterns).toEqual([
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/demo-cloud/image/upload/**",
      },
    ]);
  });

  it("enforces short-lived authenticated signed URLs on withdrawal proof endpoint", async () => {
    const { GET } = await import("@/app/api/admin/withdrawals/[id]/proof/route");

    const unauthRes = await GET(
      new Request("https://example.org/api/admin/withdrawals/wd_1/proof"),
      { params: Promise.resolve({ id: "wd_1" }) },
    );
    expect(unauthRes.status).toBe(401);

    mockAuthState.user = { id: "stranger_1", role: Role.USER };
    const forbiddenRes = await GET(
      new Request("https://example.org/api/admin/withdrawals/wd_1/proof"),
      { params: Promise.resolve({ id: "wd_1" }) },
    );
    expect(forbiddenRes.status).toBe(403);

    mockAuthState.user = { id: "org_owner_1", role: Role.ORGANIZER };
    const ownerRes = await GET(
      new Request("https://example.org/api/admin/withdrawals/wd_1/proof"),
      { params: Promise.resolve({ id: "wd_1" }) },
    );
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.headers.get("Cache-Control")).toBe("no-store");
    const ownerJson = (await ownerRes.json()) as {
      url: string;
      resourceType: string;
      expiresInSeconds: number;
    };
    expect(ownerJson.url).toContain("type=authenticated");
    expect(ownerJson.url).toContain("signature=");
    expect(ownerJson.resourceType).toBe("image");
    expect(ownerJson.expiresInSeconds).toBeLessThanOrEqual(300);
    expect(mockAuthState.auditCalls).toHaveLength(1);

    mockAuthState.withdrawal!.proofResourceType = "raw";
    const rawRes = await GET(
      new Request("https://example.org/api/admin/withdrawals/wd_1/proof"),
      { params: Promise.resolve({ id: "wd_1" }) },
    );
    expect(rawRes.status).toBe(200);
    const rawJson = (await rawRes.json()) as {
      url: string;
      resourceType: string;
    };
    expect(rawJson.resourceType).toBe("raw");
    expect(rawJson.url).toContain("/raw/download?");

    const directSigned = generateSignedPrivateDocumentUrl(
      {
        publicId: "fund-zakat/private/verification/org_1/ktp",
        resourceType: "image",
        expiresInSeconds: 9999,
      },
      {
        config: {
          cloudName: "demo-cloud",
          apiKey: "123",
          apiSecret: "secret",
        },
        nowSeconds: () => 1700000000,
      },
    );
    expect(directSigned).toContain("expires_at=1700000300");
  });
});
