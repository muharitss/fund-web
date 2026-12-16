import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuthenticateCredentials,
  mockRegisterUser,
  mockSignIn,
  mockSignOut,
  mockHeaders,
} = vi.hoisted(() => ({
  mockAuthenticateCredentials: vi.fn(),
  mockRegisterUser: vi.fn(),
  mockSignIn: vi.fn(),
  mockSignOut: vi.fn(),
  mockHeaders: vi.fn(async () => new Headers({ "x-real-ip": "203.0.113.42" })),
}));

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

vi.mock("@/features/auth/services/auth-service", () => ({
  authenticateCredentials: mockAuthenticateCredentials,
  registerUser: mockRegisterUser,
}));

vi.mock("next-auth", () => {
  class MockAuthError extends Error {}
  class MockCredentialsSignin extends MockAuthError {
    code = "credentials";
  }
  return {
    AuthError: MockAuthError,
    CredentialsSignin: MockCredentialsSignin,
    default: () => ({
      handlers: { GET: vi.fn(), POST: vi.fn() },
      auth: vi.fn(),
      signIn: mockSignIn,
      signOut: mockSignOut,
    }),
  };
});

vi.mock("next-auth/providers/credentials", () => ({
  default: (config: unknown) => config,
}));

import { AuthError, CredentialsSignin } from "next-auth";
import {
  loginAction,
  logoutAction,
  registerAction,
} from "@/features/auth/actions/auth-actions";
import {
  authorizeCredentials,
  RateLimitedCredentialsError,
} from "@/lib/auth";
import { resolveTrustHost } from "@/lib/auth/config";

function createNextRedirectError(url = "/akun"): Error & { digest: string } {
  const err = new Error("NEXT_REDIRECT") as Error & { digest: string };
  err.digest = `NEXT_REDIRECT;replace;${url};303;`;
  return err;
}

describe("auth server actions & NextAuth authorize wiring", () => {
  beforeEach(() => {
    mockAuthenticateCredentials.mockReset();
    mockRegisterUser.mockReset();
    mockSignIn.mockReset();
    mockSignOut.mockReset();
  });

  it("authorizeCredentials throws RateLimitedCredentialsError, returns null on invalid, and returns user on success", async () => {
    mockAuthenticateCredentials.mockResolvedValueOnce({
      ok: false,
      reason: "RATE_LIMITED",
    });

    await expect(
      authorizeCredentials(
        { email: "a@example.com", password: "Password1" },
        new Request("http://localhost:3000/api/auth/callback/credentials", {
          headers: { "x-real-ip": "198.51.100.8" },
        }),
      ),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });

    mockAuthenticateCredentials.mockResolvedValueOnce({
      ok: false,
      reason: "INVALID_CREDENTIALS",
    });
    await expect(
      authorizeCredentials(
        { email: "a@example.com", password: "Wrong" },
        new Request("http://localhost:3000/api/auth/callback/credentials"),
      ),
    ).resolves.toBeNull();

    const okUser = {
      id: "u1",
      name: "Ahmad",
      email: "a@example.com",
      role: Role.USER,
      tokenVersion: 2,
    };
    mockAuthenticateCredentials.mockResolvedValueOnce({
      ok: true,
      user: okUser,
    });
    await expect(
      authorizeCredentials(
        { email: "a@example.com", password: "Password1" },
        new Request("http://localhost:3000/api/auth/callback/credentials"),
      ),
    ).resolves.toEqual(okUser);
  });

  it("loginAction handles rate limit, generic auth errors, callbackUrl sanitization, and NEXT_REDIRECT", async () => {
    mockSignIn.mockRejectedValueOnce(new RateLimitedCredentialsError());
    const fd1 = new FormData();
    fd1.set("email", "a@example.com");
    fd1.set("password", "Password1");
    fd1.set("callbackUrl", "https://evil.example/phish");

    const rateLimited = await loginAction({}, fd1);
    expect(mockSignIn).toHaveBeenCalledWith("credentials", {
      email: "a@example.com",
      password: "Password1",
      redirectTo: "/akun",
    });
    expect(rateLimited.error).toContain("Terlalu banyak percobaan masuk");

    mockSignIn.mockRejectedValueOnce(new CredentialsSignin());
    const invalid = await loginAction({}, fd1);
    expect(invalid.error).toBe("Email atau password salah.");

    mockSignIn.mockRejectedValueOnce(new AuthError("generic"));
    const genericAuth = await loginAction({}, fd1);
    expect(genericAuth.error).toBe("Email atau password salah.");

    const redirectErr = createNextRedirectError("/akun");
    mockSignIn.mockRejectedValueOnce(redirectErr);
    await expect(loginAction({}, fd1)).rejects.toBe(redirectErr);

    mockSignIn.mockRejectedValueOnce(new TypeError("Invalid URL"));
    const unexpectedErr = await loginAction({}, fd1);
    expect(unexpectedErr.error).toContain("Terjadi gangguan sementara");
  });

  it("registerAction returns fieldErrors without signIn, catches DB/signIn errors, and re-throws NEXT_REDIRECT", async () => {
    const fd = new FormData();
    fd.set("name", "Ahmad");
    fd.set("email", "ahmad@example.com");
    fd.set("password", "Password1");
    fd.set("confirmPassword", "Password1");
    fd.set("callbackUrl", "/akun/riwayat");

    mockRegisterUser.mockResolvedValueOnce({
      ok: false,
      message: "Periksa kembali data pendaftaran Anda.",
      fieldErrors: { password: "Password minimal 8 karakter" },
    });
    const validationRes = await registerAction({}, fd);
    expect(validationRes.fieldErrors?.password).toBe("Password minimal 8 karakter");
    expect(mockSignIn).not.toHaveBeenCalled();

    mockRegisterUser.mockRejectedValueOnce(new Error("P1001: Can't reach database"));
    const dbFailure = await registerAction({}, fd);
    expect(dbFailure.error).toContain("Terjadi gangguan sementara pada server");
    expect(mockSignIn).not.toHaveBeenCalled();

    mockRegisterUser.mockResolvedValue({
      ok: true,
      user: {
        id: "u1",
        name: "Ahmad",
        email: "ahmad@example.com",
        role: Role.USER,
      },
    });
    mockSignIn.mockRejectedValueOnce(new AuthError("auto-login failed"));
    const autoLoginFail = await registerAction({}, fd);
    expect(autoLoginFail.error).toContain("Silakan masuk secara manual");

    mockSignIn.mockRejectedValueOnce(new TypeError("Invalid URL"));
    const unexpectedSignInFail = await registerAction({}, fd);
    expect(unexpectedSignInFail.error).toContain("Silakan masuk secara manual");

    const redirectErr = createNextRedirectError("/akun/riwayat");
    mockSignIn.mockRejectedValueOnce(redirectErr);
    await expect(registerAction({}, fd)).rejects.toBe(redirectErr);
  });

  it("resolveTrustHost handles empty AUTH_URL, AUTH_TRUST_HOST, VERCEL, and production defaults", () => {
    expect(
      resolveTrustHost({
        NODE_ENV: "production",
        AUTH_URL: "",
        AUTH_TRUST_HOST: "true",
      }),
    ).toBe(true);
    expect(
      resolveTrustHost({
        NODE_ENV: "production",
        AUTH_URL: "",
        VERCEL: "1",
      }),
    ).toBe(true);
    expect(
      resolveTrustHost({
        NODE_ENV: "development",
        AUTH_URL: "",
        AUTH_TRUST_HOST: "",
      }),
    ).toBe(true);
    expect(
      resolveTrustHost({
        NODE_ENV: "production",
        AUTH_URL: "",
        AUTH_TRUST_HOST: "",
      }),
    ).toBe(false);
    expect(
      resolveTrustHost({
        NODE_ENV: "production",
        AUTH_URL: "https://fundzakat.example.org",
      }),
    ).toBe(true);
  });

  it("logoutAction delegates to signOut redirecting to /", async () => {
    await logoutAction();
    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: "/" });
  });
});
