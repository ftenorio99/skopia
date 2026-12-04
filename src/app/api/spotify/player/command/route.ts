import { requireSession } from "@/lib/auth/session";
import { executeSpotifyCommand } from "@/lib/spotify/client";
import { readSpotifyCommand } from "@/lib/spotify/command";
import { isTrustedMutationRequest } from "@/lib/spotify/origin";
import { SPOTIFY_NO_STORE as NO_STORE, spotifyErrorResponse } from "@/lib/spotify/route-response";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  if (!isTrustedMutationRequest(request)) {
    return Response.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }

  const command = await readSpotifyCommand(request);
  if (!command) {
    return Response.json({ error: "invalid_request" }, { status: 400, headers: NO_STORE });
  }

  try {
    await executeSpotifyCommand(session.user.id, command);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return spotifyErrorResponse(error);
  }
}
