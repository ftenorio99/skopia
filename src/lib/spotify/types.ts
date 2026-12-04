// Tipos compartilhados cliente/servidor da integração Spotify (SPEC-39).
// Sem `import "server-only"`, conforme ADR 0006.

export type SpotifyOAuthOrigin = "panel" | "settings";

export type SpotifyOAuthResult = "connected" | "cancelled" | "expired" | "error" | "not_configured";

export type SpotifyRepeatState = "off" | "track" | "context";

export type SpotifyTrackItem = {
  id: string;
  name: string;
  artists: string[];
  albumName: string;
  albumArtUrl: string | null;
  durationMs: number;
  externalUrl: string | null;
};

export type SpotifyDevice = {
  id: string | null;
  name: string;
  type: string;
  volumePercent: number | null;
  supportsVolume: boolean;
  isRestricted: boolean;
};

export type SpotifyDisallows = {
  pausing: boolean;
  resuming: boolean;
  skippingPrev: boolean;
  skippingNext: boolean;
  togglingShuffle: boolean;
  togglingRepeatContext: boolean;
  togglingRepeatTrack: boolean;
};

export type SpotifyPlayerSnapshot =
  | { status: "disconnected" }
  | { status: "idle" }
  | {
      status: "playing" | "paused";
      progressMs: number;
      shuffleState: boolean;
      repeatState: SpotifyRepeatState;
      track: SpotifyTrackItem;
      device: SpotifyDevice;
      disallows: SpotifyDisallows;
    };

export type SpotifyCommandAction =
  | { action: "play" }
  | { action: "pause" }
  | { action: "next" }
  | { action: "previous" }
  | { action: "shuffle"; state: boolean }
  | { action: "repeat"; state: SpotifyRepeatState }
  | { action: "volume"; percent: number };
