import { defineSource } from "@/lib/runtime/define-source";
import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { fetchSpotifyPlayer } from "./fetch-spotify";

// "Tocando agora" é dado efêmero (ADR 0004): 5 s / velho em 30 s, sem cache local.
export const spotifySource = defineSource({
  key: "spotify-now-playing",
  fetcher: fetchSpotifyPlayer,
  ...refreshPolicies.spotifyNowPlaying,
  cache: false,
});
