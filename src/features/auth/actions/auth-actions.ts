"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { headers } from "next/headers";
import { registerUser } from "@/features/auth/services/auth-service";
import {
  requestPasswordReset,
  resetPasswordWithToken,
} from "@/features/auth/services/password-reset";
import { signIn, signOut } from "@/lib/auth";
import { createLogger } from "@/lib/logger";
import { extractClientIp } from "@/lib/utils/rate-limit";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

const authLogger = createLogger("auth");

export interface AuthActionState {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const redirectTo = sanitizeCallbackUrl(
    formData.get("callbackUrl")?.toString(),
    "/akun",
  );

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo,
    });
    return {};
  } catch (error) {
    // Biarkan Next.js NEXT_REDIRECT (hasil sukses signIn) tetap berjalan.
    if (isRedirectError(error)) {
      throw error;
    }
    if (error instanceof CredentialsSignin) {
      if (error.code === "RATE_LIMITED") {
        return {
          error:
            "Terlalu banyak percobaan masuk. Silakan coba lagi setelah beberapa menit.",
        };
      }
      return { error: "Email atau password salah." };
    }
    if (error instanceof AuthError) {
      return { error: "Email atau password salah." };
    }
    authLogger.error("Gagal memproses login", { meta: { error } });
    return {
      error: "Terjadi gangguan sementara saat masuk. Silakan coba lagi.",
    };
  }
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const ip = extractClientIp(await headers());
  const rawInput = {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  };

  let result: Awaited<ReturnType<typeof registerUser>>;
  try {
    result = await registerUser(rawInput, ip);
  } catch (error) {
    authLogger.error("Gagal memproses pendaftaran akun", { meta: { error } });
    return {
      error:
        "Terjadi gangguan sementara pada server. Silakan coba lagi beberapa saat.",
    };
  }

  if (!result.ok) {
    return {
      error: result.message,
      fieldErrors: result.fieldErrors,
    };
  }

  const redirectTo = sanitizeCallbackUrl(
    formData.get("callbackUrl")?.toString(),
    "/akun",
  );

  try {
    await signIn("credentials", {
      email: result.user.email,
      password: String(rawInput.password ?? ""),
      redirectTo,
    });
    return {};
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    if (!(error instanceof AuthError)) {
      authLogger.error("Gagal membuat sesi otomatis setelah pendaftaran", {
        meta: { error },
      });
    }
    return {
      error: "Akun berhasil dibuat. Silakan masuk secara manual.",
    };
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const ip = extractClientIp(await headers());
  const result = await requestPasswordReset(
    { email: formData.get("email") },
    ip,
  );
  if (!result.ok) {
    return { error: result.message, fieldErrors: result.fieldErrors };
  }
  return { success: result.message };
}

export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const ip = extractClientIp(await headers());
  const result = await resetPasswordWithToken(
    {
      token: formData.get("token"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    },
    ip,
  );
  if (!result.ok) {
    return { error: result.message, fieldErrors: result.fieldErrors };
  }
  return { success: result.message };
}
