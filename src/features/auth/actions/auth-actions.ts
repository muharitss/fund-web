"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { headers } from "next/headers";
import { registerUser } from "@/features/auth/services/auth-service";
import { signIn, signOut } from "@/lib/auth";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

export interface AuthActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

async function getClientIpFromHeaders(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headerStore.get("x-real-ip")?.trim() || "unknown";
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
    // Biarkan Next.js NEXT_REDIRECT (hasil sukses signIn) tetap berjalan.
    throw error;
  }
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const ip = await getClientIpFromHeaders();
  const rawInput = {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  };

  const result = await registerUser(rawInput, ip);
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
    if (error instanceof AuthError) {
      return {
        error: "Akun berhasil dibuat. Silakan masuk secara manual.",
      };
    }
    throw error;
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
