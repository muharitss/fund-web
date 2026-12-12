import "server-only";
import type { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

export interface CurrentUser {
  id: string;
  role: Role;
  name?: string | null;
  email?: string | null;
}

export interface CurrentUserLookup {
  findUserById: (id: string) => Promise<{
    id: string;
    role: Role;
    isActive: boolean;
    name: string | null;
    email: string | null;
  } | null>;
}

const defaultUserLookup: CurrentUserLookup = {
  findUserById: (id) =>
    prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        isActive: true,
        name: true,
        email: true,
      },
    }),
};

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

export async function getCurrentUser(
  deps: CurrentUserLookup = defaultUserLookup,
): Promise<CurrentUser | null> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.role) return null;

  const dbUser = await deps.findUserById(user.id);
  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  return {
    id: dbUser.id,
    role: dbUser.role,
    name: dbUser.name ?? null,
    email: dbUser.email ?? null,
  };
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
