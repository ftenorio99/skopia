import "server-only";

import { requireSession } from "@/lib/auth/session";

import { SpotifyApiError } from "./client";

export const SPOTIFY_NO_STORE = { "Cache-Control": "no-store" };

export function spotifyErrorResponse(error: unknown): Response {
  if (!(error instanceof SpotifyApiError)) {
    return Response.json({ error: "internal" }, { status: 500, headers: SPOTIFY_NO_STORE });
  }

  const { code, status, retryAfterSeconds } = error;
  const headers = new Headers(SPOTIFY_NO_STORE);
  if (retryAfterSeconds !== undefined) headers.set("Retry-After", String(retryAfterSeconds));
  return Response.json({ error: code, retryAfterSeconds }, { status, headers });
}

export async function spotifyReadResponse(read: (userId: string) => Promise<unknown>) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: SPOTIFY_NO_STORE });
  }

  try {
    return Response.json(await read(session.user.id), { headers: SPOTIFY_NO_STORE });
  } catch (error) {
    return spotifyErrorResponse(error);
  }
}
