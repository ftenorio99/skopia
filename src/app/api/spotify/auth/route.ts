import { requireSession } from "@/lib/auth/session";
import { isTrustedMutationRequest } from "@/lib/spotify/origin";
import { disconnectSpotify } from "@/lib/spotify/store";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function DELETE(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  if (!isTrustedMutationRequest(request)) {
    return Response.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }

  try {
    await disconnectSpotify(session.user.id);
    return Response.json({ disconnected: true }, { headers: NO_STORE });
  } catch {
    return Response.json({ error: "internal" }, { status: 500, headers: NO_STORE });
  }
}
