import { NextResponse } from "next/server";

import { requireSession } from "@/lib/auth/session";
import { SPOTIFY_SCOPES } from "@/lib/spotify/client";
import { getSpotifyConfig, getTrustedAppOrigin } from "@/lib/spotify/config";
import {
  buildReturnUrl,
  isTrustedOAuthStartRequest,
  parseOAuthOriginParam,
} from "@/lib/spotify/origin";
import { createOAuthState } from "@/lib/spotify/store";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const OAUTH_REDIRECT_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

function redirectWithNoReferrer(url: string) {
  return NextResponse.redirect(url, { status: 302, headers: OAUTH_REDIRECT_HEADERS });
}

export async function GET(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    const trusted = getTrustedAppOrigin();
    const loginUrl = trusted
      ? new URL("/login", trusted).toString()
      : new URL("/login", request.url).toString();
    return redirectWithNoReferrer(loginUrl);
  }

  if (!isTrustedOAuthStartRequest(request)) {
    return Response.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }

  const requestUrl = new URL(request.url);
  const origin = parseOAuthOriginParam(requestUrl.searchParams.get("origin"));
  if (!origin) {
    return Response.json({ error: "invalid_request" }, { status: 400, headers: NO_STORE });
  }

  const trustedOrigin = getTrustedAppOrigin() ?? requestUrl.origin;
  const config = getSpotifyConfig();
  if (!config) {
    return redirectWithNoReferrer(buildReturnUrl(origin, "not_configured", trustedOrigin));
  }

  const { state } = await createOAuthState(session.user.id, session.session.id, origin);

  const authorizeUrl = new URL(`${config.accountsUrl}/authorize`);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", config.clientId);
  authorizeUrl.searchParams.set("scope", SPOTIFY_SCOPES);
  if (requestUrl.searchParams.get("consent") === "playlists") {
    authorizeUrl.searchParams.set("show_dialog", "true");
  }
  authorizeUrl.searchParams.set("redirect_uri", config.redirectUri);
  authorizeUrl.searchParams.set("state", state);

  return redirectWithNoReferrer(authorizeUrl.toString());
}
