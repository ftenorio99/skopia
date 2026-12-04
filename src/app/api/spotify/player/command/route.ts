import { requireSession } from "@/lib/auth/session";
import { executeSpotifyCommand } from "@/lib/spotify/client";
import { MAX_COMMAND_BODY_BYTES, parseSpotifyCommand } from "@/lib/spotify/command";
import { isTrustedMutationRequest } from "@/lib/spotify/origin";
import { SPOTIFY_NO_STORE as NO_STORE, spotifyErrorResponse } from "@/lib/spotify/route-response";

export const dynamic = "force-dynamic";

function isJson(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  return type.split(";")[0].trim().toLowerCase() === "application/json";
}

async function readBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!isJson(request) || declared > MAX_COMMAND_BODY_BYTES) return null;
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_COMMAND_BODY_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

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

  const command = parseSpotifyCommand(await readBody(request));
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
