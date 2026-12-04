import { NextResponse } from "next/server";

import { requireSession } from "@/lib/auth/session";
import { exchangeAuthorizationCode, SpotifyApiError } from "@/lib/spotify/client";
import { getSpotifyConfig, getTrustedAppOrigin } from "@/lib/spotify/config";
import { buildReturnUrl } from "@/lib/spotify/origin";
import { consumeOAuthState, saveOAuthTokens } from "@/lib/spotify/store";
import type { SpotifyOAuthOrigin } from "@/lib/spotify/types";

export const dynamic = "force-dynamic";

const OAUTH_REDIRECT_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

function redirectWithNoReferrer(url: string) {
  return NextResponse.redirect(url, { status: 302, headers: OAUTH_REDIRECT_HEADERS });
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const trustedOrigin = getTrustedAppOrigin() ?? requestUrl.origin;

  let session;
  try {
    session = await requireSession();
  } catch {
    return redirectWithNoReferrer(new URL("/login", trustedOrigin).toString());
  }

  const state = requestUrl.searchParams.get("state");
  const code = requestUrl.searchParams.get("code");
  const error = requestUrl.searchParams.get("error");

  if (!state) {
    return redirectWithNoReferrer(buildReturnUrl("panel", "error", trustedOrigin));
  }

  const stateRow = await consumeOAuthState(state, session.user.id, session.session.id);
  if (!stateRow) {
    return redirectWithNoReferrer(buildReturnUrl("panel", "expired", trustedOrigin));
  }

  const origin: SpotifyOAuthOrigin = stateRow.origin === "settings" ? "settings" : "panel";

  if (stateRow.expiresAt.getTime() <= Date.now()) {
    return redirectWithNoReferrer(buildReturnUrl(origin, "expired", trustedOrigin));
  }

  if (error === "access_denied") {
    return redirectWithNoReferrer(buildReturnUrl(origin, "cancelled", trustedOrigin));
  }

  if (error || !code) {
    return redirectWithNoReferrer(buildReturnUrl(origin, "error", trustedOrigin));
  }

  const config = getSpotifyConfig();
  if (!config) {
    return redirectWithNoReferrer(buildReturnUrl(origin, "not_configured", trustedOrigin));
  }

  try {
    const tokens = await exchangeAuthorizationCode(code, config);
    const saved = await saveOAuthTokens({
      userId: session.user.id,
      expectedGeneration: stateRow.expectedGeneration,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresInSeconds: tokens.expiresInSeconds,
      scope: tokens.scope,
      encryptionKey: config.encryptionKey,
    });

    if (!saved) {
      return redirectWithNoReferrer(buildReturnUrl(origin, "expired", trustedOrigin));
    }

    return redirectWithNoReferrer(buildReturnUrl(origin, "connected", trustedOrigin));
  } catch (failure) {
    if (failure instanceof SpotifyApiError && failure.code === "spotify_playlist_scope_required") {
      return redirectWithNoReferrer(buildReturnUrl(origin, "scope_required", trustedOrigin));
    }
    return redirectWithNoReferrer(buildReturnUrl(origin, "error", trustedOrigin));
  }
}
