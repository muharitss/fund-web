import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authenticateCredentials } from "@/features/auth/services/auth-service";
import { authConfig } from "@/lib/auth/config";
import { extractClientIp } from "@/lib/utils/rate-limit";

export class RateLimitedCredentialsError extends CredentialsSignin {
  override code = "RATE_LIMITED";
}

export async function authorizeCredentials(
  credentials: Partial<Record<string, unknown>>,
  request: Request,
) {
  const ip = extractClientIp(request.headers);
  const result = await authenticateCredentials(credentials, ip);

  if (!result.ok) {
    if (result.reason === "RATE_LIMITED") {
      throw new RateLimitedCredentialsError();
    }
    return null;
  }

  return result.user;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: authorizeCredentials,
    }),
  ],
});
