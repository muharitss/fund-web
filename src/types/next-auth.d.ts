import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    id?: string;
    role?: Role;
    tokenVersion?: number;
  }

  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
      tokenVersion: number;
    };
  }
}
