import { getSpotifyPlayerState } from "@/lib/spotify/client";
import { spotifyReadResponse } from "@/lib/spotify/route-response";

export const dynamic = "force-dynamic";

export function GET() {
  return spotifyReadResponse(getSpotifyPlayerState);
}
