function tryParseOrigin(raw: string | undefined | null): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Verifikasi Origin permintaan mutasi browser terhadap host aktif dan URL aplikasi
 * sebagai pertahanan CSRF tambahan di samping cookie SameSite dan Next.js Server Actions.
 */
export function isAllowedRequestOrigin(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    return true;
  }

  const incomingOrigin = tryParseOrigin(originHeader);
  if (!incomingOrigin) {
    return false;
  }

  const allowedOrigins = new Set<string>();

  const requestOrigin = tryParseOrigin(request.url);
  if (requestOrigin) {
    allowedOrigins.add(requestOrigin);
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = forwardedHost || request.headers.get("host")?.trim();
  if (hostHeader) {
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    if (forwardedProto === "http" || forwardedProto === "https") {
      const origin = tryParseOrigin(`${forwardedProto}://${hostHeader}`);
      if (origin) allowedOrigins.add(origin);
    } else {
      for (const proto of ["https", "http"]) {
        const origin = tryParseOrigin(`${proto}://${hostHeader}`);
        if (origin) allowedOrigins.add(origin);
      }
    }
  }

  for (const envUrl of [env.APP_URL, env.NEXT_PUBLIC_APP_URL, env.AUTH_URL]) {
    const origin = tryParseOrigin(envUrl);
    if (origin) allowedOrigins.add(origin);
  }

  return allowedOrigins.has(incomingOrigin);
}
