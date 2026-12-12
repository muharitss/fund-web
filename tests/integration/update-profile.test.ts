import { describe, expect, it, vi } from "vitest";
import {
  updateUserAvatar,
  updateUserProfile,
  type AvatarStorageAdapter,
  type UpdateProfileRepository,
} from "@/features/users/services/update-profile";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const PNG_MAGIC = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function createProfileRepo(initial?: {
  imagePublicId?: string | null;
  isActive?: boolean;
}) {
  const state = {
    name: "Nama Awal",
    email: "user@example.com",
    role: "USER",
    isActive: initial?.isActive ?? true,
    phone: null as string | null,
    address: null as string | null,
    bio: null as string | null,
    image: null as string | null,
    imagePublicId: initial?.imagePublicId ?? null,
    lastUpdatedUserId: null as string | null,
  };

  const repo: UpdateProfileRepository = {
    async updateProfile(userId, data) {
      if (!state.isActive) return null;
      state.lastUpdatedUserId = userId;
      state.name = data.name;
      state.phone = data.phone;
      state.address = data.address;
      state.bio = data.bio;
      return {
        id: userId,
        name: state.name,
        phone: state.phone,
        address: state.address,
        bio: state.bio,
      };
    },
    async findAvatarMeta(userId) {
      return {
        id: userId,
        imagePublicId: state.imagePublicId,
        isActive: state.isActive,
      };
    },
    async updateAvatar(userId, data) {
      state.lastUpdatedUserId = userId;
      state.image = data.image;
      state.imagePublicId = data.imagePublicId;
    },
  };

  return { repo, state };
}

describe("updateProfile & avatar integration", () => {
  it("updates only current user profile and strips forbidden fields (role, email, isActive)", async () => {
    const { repo, state } = createProfileRepo();

    const result = await updateUserProfile(
      "user_1",
      {
        name: "Budi Dermawan",
        phone: "0812-3456-7890",
        address: "Jl. Kebaikan No. 1",
        bio: "Senang berbagi.",
        role: "ADMIN",
        email: "hacked@example.com",
        isActive: false,
      },
      repo,
    );

    expect(result.ok).toBe(true);
    expect(state.lastUpdatedUserId).toBe("user_1");
    expect(state.name).toBe("Budi Dermawan");
    expect(state.phone).toBe("081234567890");
    expect(state.role).toBe("USER");
    expect(state.email).toBe("user@example.com");
    expect(state.isActive).toBe(true);
  });

  it("rejects invalid phone or too-short name", async () => {
    const { repo } = createProfileRepo();

    const invalid = await updateUserProfile(
      "user_1",
      {
        name: "A",
        phone: "12345",
        address: "",
        bio: "",
      },
      repo,
    );

    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.fieldErrors?.name).toBeDefined();
      expect(invalid.fieldErrors?.phone).toBeDefined();
    }
  });

  it("validates avatar MIME/magic bytes/size, deletes old avatar after new succeeds, and handles unconfigured Cloudinary", async () => {
    const { repo, state } = createProfileRepo({ imagePublicId: "old_pub_1" });
    const destroyMock = vi.fn(async () => undefined);
    const uploadMock = vi.fn(async () => ({
      secureUrl: "https://res.cloudinary.com/demo/image/upload/new.png",
      publicId: "new_pub_2",
    }));

    const unconfiguredStorage: AvatarStorageAdapter = {
      isConfigured: () => false,
      upload: uploadMock,
      destroy: destroyMock,
    };

    const unconfigured = await updateUserAvatar(
      "user_1",
      { type: "image/png", size: PNG_MAGIC.length, bytes: PNG_MAGIC },
      { repo, storage: unconfiguredStorage },
    );
    expect(unconfigured.ok).toBe(false);
    expect(uploadMock).not.toHaveBeenCalled();

    const storage: AvatarStorageAdapter = {
      isConfigured: () => true,
      upload: uploadMock,
      destroy: destroyMock,
    };

    const spoofed = await updateUserAvatar(
      "user_1",
      {
        type: "image/png",
        size: 12,
        bytes: new Uint8Array(12).fill(0x41),
      },
      { repo, storage },
    );
    expect(spoofed.ok).toBe(false);

    const oversized = await updateUserAvatar(
      "user_1",
      {
        type: "image/png",
        size: 2 * 1024 * 1024 + 1,
        bytes: PNG_MAGIC,
      },
      { repo, storage },
    );
    expect(oversized.ok).toBe(false);

    const success = await updateUserAvatar(
      "user_1",
      { type: "image/png", size: PNG_MAGIC.length, bytes: PNG_MAGIC },
      { repo, storage },
    );
    expect(success).toEqual({
      ok: true,
      imageUrl: "https://res.cloudinary.com/demo/image/upload/new.png",
    });
    expect(state.imagePublicId).toBe("new_pub_2");
    expect(destroyMock).toHaveBeenCalledWith("old_pub_1");
  });
});
