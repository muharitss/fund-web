import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface UserProfileView {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  imagePublicId: string | null;
  role: Role;
  phone: string | null;
  address: string | null;
  bio: string | null;
}

export async function getUserProfile(
  userId: string,
): Promise<UserProfileView | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      imagePublicId: true,
      role: true,
      isActive: true,
      profile: {
        select: {
          phone: true,
          address: true,
          bio: true,
        },
      },
    },
  });

  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    imagePublicId: user.imagePublicId,
    role: user.role,
    phone: user.profile?.phone ?? null,
    address: user.profile?.address ?? null,
    bio: user.profile?.bio ?? null,
  };
}
