import { Role } from "@prisma/client";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import {
  checkLoginIpRateLimit,
  checkLoginRateLimit,
  checkRegisterRateLimit,
  getDefaultAuthRateLimitStore,
  isLoginIpRateLimited,
  resetLoginRateLimit,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

// Hash dummy bcrypt cost 12 konstan untuk menyamakan waktu respons saat email tidak ditemukan/nonaktif.
const DUMMY_PASSWORD_HASH =
  "$2b$12$Kgo3gnJcerBJQfpfjzBV8.xxrQhbVwVzP5gYoVY5bhkgNIm/VOh4i";

export interface AuthUserRecord {
  id: string;
  name: string | null;
  email: string;
  passwordHash: string | null;
  role: Role;
  isActive: boolean;
  tokenVersion?: number;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<AuthUserRecord | null>;
  createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
  }): Promise<Pick<AuthUserRecord, "id" | "name" | "email" | "role">>;
}

const prismaAuthRepository: AuthRepository = {
  findUserByEmail(email) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        role: true,
        isActive: true,
        tokenVersion: true,
      },
    });
  },
  createUser(data) {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
        profile: { create: {} },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });
  },
};

export interface AuthServiceDeps {
  repo?: AuthRepository;
  rateLimitStore?: AnyRateLimitStore;
}

export type RegisterResult =
  | { ok: true; user: { id: string; name: string | null; email: string; role: Role } }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function registerUser(
  rawInput: unknown,
  clientIp: string,
  deps: AuthServiceDeps = {},
): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(rawInput);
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
      message: "Periksa kembali data pendaftaran Anda.",
      fieldErrors,
    };
  }

  const repo = deps.repo ?? prismaAuthRepository;
  const store = deps.rateLimitStore ?? getDefaultAuthRateLimitStore();

  const limit = await checkRegisterRateLimit(clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      message: `Terlalu banyak percobaan pendaftaran. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
    };
  }

  const existing = await repo.findUserByEmail(parsed.data.email);
  if (existing) {
    await verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH);
    return {
      ok: false,
      message: "Pendaftaran tidak dapat diproses dengan email tersebut.",
    };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  try {
    const user = await repo.createUser({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      // Role selalu dipaksa USER di server; input role dari client diabaikan.
      role: Role.USER,
    });

    return { ok: true, user };
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      return {
        ok: false,
        message: "Pendaftaran tidak dapat diproses dengan email tersebut.",
      };
    }
    throw error;
  }
}

export type CredentialsResult =
  | {
      ok: true;
      user: {
        id: string;
        name: string | null;
        email: string;
        role: Role;
        tokenVersion: number;
      };
    }
  | { ok: false; reason: "RATE_LIMITED" | "INVALID_CREDENTIALS" };

export async function authenticateCredentials(
  rawInput: unknown,
  clientIp: string,
  deps: AuthServiceDeps = {},
): Promise<CredentialsResult> {
  const repo = deps.repo ?? prismaAuthRepository;
  const store = deps.rateLimitStore ?? getDefaultAuthRateLimitStore();

  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, reason: "INVALID_CREDENTIALS" };
  }

  const ipPeek = await isLoginIpRateLimited(clientIp, store);
  if (ipPeek !== null) {
    if (!ipPeek.allowed) {
      return { ok: false, reason: "RATE_LIMITED" };
    }
  } else {
    const ipLimit = await checkLoginIpRateLimit(clientIp, store);
    if (!ipLimit.allowed) {
      return { ok: false, reason: "RATE_LIMITED" };
    }
  }

  const limit = await checkLoginRateLimit(clientIp, parsed.data.email, store);
  if (!limit.allowed) {
    return { ok: false, reason: "RATE_LIMITED" };
  }

  const user = await repo.findUserByEmail(parsed.data.email);
  if (!user || !user.passwordHash || !user.isActive) {
    await verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH);
    if (ipPeek !== null) {
      await checkLoginIpRateLimit(clientIp, store);
    }
    return { ok: false, reason: "INVALID_CREDENTIALS" };
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    if (ipPeek !== null) {
      await checkLoginIpRateLimit(clientIp, store);
    }
    return { ok: false, reason: "INVALID_CREDENTIALS" };
  }

  await resetLoginRateLimit(clientIp, parsed.data.email, store);

  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    },
  };
}
