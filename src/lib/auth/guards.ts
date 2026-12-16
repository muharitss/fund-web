import "server-only";
import { cache } from "react";
import { AdminSubRole, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasAdminPermission, type AdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

export interface CurrentUser {
  id: string;
  role: Role;
  adminSubRole?: AdminSubRole | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export class UnauthorizedError extends Error {
  readonly statusCode = 401;
  constructor(message = "Autentikasi diperlukan") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  readonly statusCode = 403;
  constructor(message = "Anda tidak memiliki akses ke sumber daya ini") {
    super(message);
    this.name = "ForbiddenError";
  }
}

const loadCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.role) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      role: true,
      adminSubRole: true,
      isActive: true,
      tokenVersion: true,
      name: true,
      email: true,
      image: true,
    },
  });
  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  const sessionTokenVersion =
    typeof user.tokenVersion === "number" ? user.tokenVersion : 0;
  const dbTokenVersion =
    typeof dbUser.tokenVersion === "number" ? dbUser.tokenVersion : 0;
  if (sessionTokenVersion !== dbTokenVersion) {
    return null;
  }

  return {
    id: dbUser.id,
    role: dbUser.role,
    ...(dbUser.role === Role.ADMIN
      ? { adminSubRole: dbUser.adminSubRole ?? AdminSubRole.SUPER_ADMIN }
      : {}),
    name: dbUser.name ?? null,
    email: dbUser.email ?? null,
    ...(dbUser.image !== undefined ? { image: dbUser.image } : {}),
  };
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return loadCurrentUser();
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    throw new ForbiddenError();
  }
  return user;
}

export async function requireAdminPermission(
  permission: AdminPermission,
): Promise<CurrentUser> {
  const user = await requireRole(Role.ADMIN);
  if (!hasAdminPermission(user, permission)) {
    throw new ForbiddenError();
  }
  return user;
}

export async function requireAdminPagePermission(
  callbackUrl: string,
  permission: AdminPermission,
): Promise<CurrentUser> {
  const user = await requirePageRole(callbackUrl, Role.ADMIN);
  if (!hasAdminPermission(user, permission)) {
    redirect("/admin?forbidden=1");
  }
  return user;
}

export async function requirePageUser(
  callbackUrl: string,
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const safeCallback = sanitizeCallbackUrl(callbackUrl, "/akun");
    redirect(`/masuk?callbackUrl=${encodeURIComponent(safeCallback)}`);
  }
  return user;
}

export async function requirePageRole(
  callbackUrl: string,
  ...roles: Role[]
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const safeCallback = sanitizeCallbackUrl(callbackUrl, "/");
    redirect(`/masuk?callbackUrl=${encodeURIComponent(safeCallback)}`);
  }
  if (!roles.includes(user.role)) {
    redirect("/");
  }
  return user;
}
