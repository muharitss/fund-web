import type { Role } from "@prisma/client";
import type { NextAuthConfig } from "next-auth";

const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export function resolveTrustHost(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const trustHostFlag = env.AUTH_TRUST_HOST?.trim().toLowerCase();
  if (trustHostFlag === "true" || trustHostFlag === "1") {
    return true;
  }
  if (Boolean(env.AUTH_URL?.trim() || env.NEXTAUTH_URL?.trim())) {
    return true;
  }
  if (env.VERCEL === "1" || env.CF_PAGES === "1") {
    return true;
  }
  return env.NODE_ENV !== "production";
}

export const authConfig = {
  trustHost: resolveTrustHost(),
  pages: {
    signIn: "/masuk",
  },
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        if (user.id) token.id = user.id;
        if (user.role) token.role = user.role;
        if (typeof user.tokenVersion === "number") {
          token.tokenVersion = user.tokenVersion;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (typeof token.id === "string") {
          session.user.id = token.id;
        }
        if (typeof token.role === "string") {
          session.user.role = token.role as Role;
        }
        session.user.tokenVersion =
          typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
