import "server-only";

import { getTrustedAppOrigin } from "./config";
import type { SpotifyOAuthOrigin, SpotifyOAuthResult } from "./types";

const RETURN_PATHS: Record<SpotifyOAuthOrigin, string> = {
  panel: "/?panel=spotify",
  settings: "/settings",
};

export function parseOAuthOriginParam(raw: string | null): SpotifyOAuthOrigin | null {
  if (raw === null) return "panel";
  if (raw === "panel" || raw === "settings") return raw;
  return null;
}

export function buildReturnUrl(
  origin: SpotifyOAuthOrigin,
  result: SpotifyOAuthResult,
  trustedBaseOrigin?: string | null,
): string {
  const basePath = RETURN_PATHS[origin];
  const separator = basePath.includes("?") ? "&" : "?";
  const relative = `${basePath}${separator}spotify=${encodeURIComponent(result)}`;
  if (trustedBaseOrigin) {
    return new URL(relative, trustedBaseOrigin).toString();
  }
  return relative;
}

function originFromHeader(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

// Valida CSRF em endpoints mutáveis (POST/DELETE) contra `BETTER_AUTH_URL`.
export function isTrustedMutationRequest(request: Request): boolean {
  const trustedOrigin = getTrustedAppOrigin();
  if (!trustedOrigin) return false;

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  const originHeader = originFromHeader(request.headers.get("origin"));
  if (originHeader) {
    return originHeader === trustedOrigin;
  }

  const refererOrigin = originFromHeader(request.headers.get("referer"));
  if (refererOrigin && (!secFetchSite || secFetchSite === "same-origin")) {
    return refererOrigin === trustedOrigin;
  }

  return false;
}

// Valida CSRF no início do fluxo OAuth (`GET /api/spotify/auth/start`).
export function isTrustedOAuthStartRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") return false;

  if (secFetchSite === "same-origin") {
    const trustedOrigin = getTrustedAppOrigin();
    if (!trustedOrigin) return false;
    const refererOrigin = originFromHeader(request.headers.get("referer"));
    return refererOrigin === trustedOrigin;
  }

  return true;
}
