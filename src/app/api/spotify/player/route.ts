import { requireSession } from "@/lib/auth/session";
import { getSpotifyPlayerState, SpotifyApiError } from "@/lib/spotify/client";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  try {
    const snapshot = await getSpotifyPlayerState(session.user.id);
    return Response.json(snapshot, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof SpotifyApiError) {
      const headers: Record<string, string> = { ...NO_STORE };
      if (error.retryAfterSeconds !== undefined) {
        headers["Retry-After"] = String(error.retryAfterSeconds);
      }
      return Response.json(
        {
          error: error.code,
          ...(error.retryAfterSeconds !== undefined
            ? { retryAfterSeconds: error.retryAfterSeconds }
            : {}),
        },
        { status: error.status, headers },
      );
    }
    return Response.json({ error: "internal" }, { status: 500, headers: NO_STORE });
  }
}
