import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authenticateCredentials } from "@/features/auth/services/auth-service";
import { authConfig } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";

export class RateLimitedCredentialsError extends CredentialsSignin {
  override code = "RATE_LIMITED";
}

function getClientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const ip = getClientIpFromRequest(request);
        const result = await authenticateCredentials(credentials, ip);

        if (!result.ok) {
          if (result.reason === "RATE_LIMITED") {
            throw new RateLimitedCredentialsError();
          }
          return null;
        }

        return result.user;
      },
    }),
  ],
});
