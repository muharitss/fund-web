import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { createLogger } from "@/lib/logger";

const healthLogger = createLogger("health/ready");

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function extractHealthToken(request: Request): string {
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return request.headers.get("x-health-token")?.trim() ?? "";
}

export interface HealthReadyDeps {
  checkDatabase?: () => Promise<void>;
  expectedToken?: string;
}

export async function handleHealthReady(
  request: Request,
  deps: HealthReadyDeps = {},
): Promise<NextResponse> {
  const expectedToken =
    deps.expectedToken !== undefined
      ? deps.expectedToken
      : (process.env.HEALTH_READY_TOKEN?.trim() ?? "");

  if (expectedToken) {
    const provided = extractHealthToken(request);
    if (!provided || !constantTimeEquals(provided, expectedToken)) {
      return NextResponse.json(
        { status: "unauthorized" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const checkDatabase =
    deps.checkDatabase ??
    (async () => {
      await prisma.$queryRaw`SELECT 1`;
    });

  try {
    await checkDatabase();
    return NextResponse.json(
      {
        status: "ready",
        database: "ok",
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    healthLogger.error("Readiness database check gagal", {
      meta: { error },
    });
    return NextResponse.json(
      {
        status: "not_ready",
        database: "error",
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
