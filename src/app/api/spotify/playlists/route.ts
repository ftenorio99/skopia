import { listSpotifyPlaylists, MAX_PLAYLIST_OFFSET, SpotifyApiError } from "@/lib/spotify/client";
import { spotifyReadResponse } from "@/lib/spotify/route-response";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return spotifyReadResponse((userId) => {
    const offsets = new URL(request.url).searchParams.getAll("offset");
    const raw = offsets[0] ?? "0";
    const offset = Number(raw);
    if (offsets.length > 1 || !raw || /\D/.test(raw) || offset > MAX_PLAYLIST_OFFSET) {
      throw new SpotifyApiError(400, "invalid_request");
    }
    return listSpotifyPlaylists(userId, offset);
  });
}
