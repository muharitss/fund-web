import "server-only";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import { isCloudinaryConfigured } from "@/lib/cloudinary/client";
import {
  deleteCloudinaryAsset,
  uploadImageToCloudinary,
  validateAvatarFile,
  type CloudinaryUploadResult,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { updateProfileSchema } from "@/lib/validations/profile";

export interface UpdateProfileRepository {
  updateProfile(
    userId: string,
    data: {
      name: string;
      phone: string | null;
      address: string | null;
      bio: string | null;
    },
  ): Promise<{
    id: string;
    name: string | null;
    phone: string | null;
    address: string | null;
    bio: string | null;
  } | null>;
  findAvatarMeta(
    userId: string,
  ): Promise<{ id: string; imagePublicId: string | null; isActive: boolean } | null>;
  updateAvatar(
    userId: string,
    data: { image: string; imagePublicId: string },
  ): Promise<void>;
}

const prismaRepo: UpdateProfileRepository = {
  async updateProfile(userId, data) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, isActive: true },
      });
      if (!existing || !existing.isActive) return null;

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { name: data.name },
        select: { id: true, name: true },
      });

      const updatedProfile = await tx.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          phone: data.phone,
          address: data.address,
          bio: data.bio,
        },
        update: {
          phone: data.phone,
          address: data.address,
          bio: data.bio,
        },
        select: { phone: true, address: true, bio: true },
      });

      return {
        id: updatedUser.id,
        name: updatedUser.name,
        phone: updatedProfile.phone,
        address: updatedProfile.address,
        bio: updatedProfile.bio,
      };
    });
  },
  findAvatarMeta: (userId) =>
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, imagePublicId: true, isActive: true },
    }),
  async updateAvatar(userId, data) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        image: data.image,
        imagePublicId: data.imagePublicId,
      },
    });
  },
};

export type UpdateProfileResult =
  | {
      ok: true;
      profile: {
        id: string;
        name: string | null;
        phone: string | null;
        address: string | null;
        bio: string | null;
      };
    }
  | {
      ok: false;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function updateUserProfile(
  userId: string,
  rawInput: unknown,
  repo: UpdateProfileRepository = prismaRepo,
): Promise<UpdateProfileResult> {
  const parsed = updateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      message: "Periksa kembali data profil Anda.",
      fieldErrors,
    };
  }

  const saved = await repo.updateProfile(userId, parsed.data);
  if (!saved) {
    return { ok: false, message: "Akun tidak ditemukan atau tidak aktif." };
  }

  return { ok: true, profile: saved };
}

export interface AvatarStorageAdapter {
  isConfigured: () => boolean;
  upload: (input: {
    bytes: Uint8Array;
    mimeType: string;
    folder: string;
  }) => Promise<CloudinaryUploadResult>;
  destroy: (publicId: string) => Promise<void>;
}

const defaultAvatarStorage: AvatarStorageAdapter = {
  isConfigured: () => isCloudinaryConfigured(),
  upload: (input) => uploadImageToCloudinary(input),
  destroy: (publicId) => deleteCloudinaryAsset(publicId),
};

export type UpdateAvatarResult =
  | { ok: true; imageUrl: string }
  | { ok: false; message: string };

export async function updateUserAvatar(
  userId: string,
  file: { type: string; size: number; bytes: Uint8Array },
  deps: {
    repo?: UpdateProfileRepository;
    storage?: AvatarStorageAdapter;
  } = {},
): Promise<UpdateAvatarResult> {
  const repo = deps.repo ?? prismaRepo;
  const storage = deps.storage ?? defaultAvatarStorage;

  if (!storage.isConfigured()) {
    return {
      ok: false,
      message: "Unggah foto profil belum tersedia karena Cloudinary belum dikonfigurasi.",
    };
  }

  const validation = validateAvatarFile(file);
  if (!validation.ok) {
    return { ok: false, message: validation.message };
  }

  const user = await repo.findAvatarMeta(userId);
  if (!user || !user.isActive) {
    return { ok: false, message: "Akun tidak ditemukan atau tidak aktif." };
  }

  const uploaded = await storage.upload({
    bytes: file.bytes,
    mimeType: validation.mimeType,
    folder: CLOUDINARY_FOLDERS.avatars,
  });

  try {
    await repo.updateAvatar(userId, {
      image: uploaded.secureUrl,
      imagePublicId: uploaded.publicId,
    });
  } catch (error) {
    await storage.destroy(uploaded.publicId).catch(() => undefined);
    throw error;
  }

  if (user.imagePublicId && user.imagePublicId !== uploaded.publicId) {
    await storage.destroy(user.imagePublicId).catch((err) => {
      console.warn("[avatar] Gagal menghapus avatar lama", err);
    });
  }

  return { ok: true, imageUrl: uploaded.secureUrl };
}
