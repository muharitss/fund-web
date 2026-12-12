import "server-only";
import type { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

export interface CurrentUser {
  id: string;
  role: Role;
  name?: string | null;
  email?: string | null;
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

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.role) return null;
  return {
    id: user.id,
    role: user.role,
    name: user.name ?? null,
    email: user.email ?? null,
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
