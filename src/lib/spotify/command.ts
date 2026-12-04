import type { SpotifyCommandAction, SpotifyRepeatState } from "./types";

export const MAX_COMMAND_BODY_BYTES = 1024;
export const VOLUME_STEP = 5;

export function stepVolumeUp(current: number): number {
  return Math.min(100, Math.round(current) + VOLUME_STEP);
}

export function stepVolumeDown(current: number): number {
  return Math.max(0, Math.round(current) - VOLUME_STEP);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRepeatState(value: unknown): value is SpotifyRepeatState {
  return value === "off" || value === "track" || value === "context";
}

// Valida e interpreta o corpo JSON de POST /api/spotify/player/command.
// `volume` aceita qualquer inteiro de 0 a 100 inclusive (sem exigir múltiplo de 5).
export function parseSpotifyCommand(body: unknown): SpotifyCommandAction | null {
  if (!isRecord(body) || typeof body.action !== "string") return null;

  switch (body.action) {
    case "play":
    case "pause":
    case "next":
    case "previous":
      return { action: body.action };
    case "shuffle":
      return typeof body.state === "boolean" ? { action: "shuffle", state: body.state } : null;
    case "repeat":
      return isRepeatState(body.state) ? { action: "repeat", state: body.state } : null;
    case "volume":
      return typeof body.percent === "number" &&
        Number.isInteger(body.percent) &&
        body.percent >= 0 &&
        body.percent <= 100
        ? { action: "volume", percent: body.percent }
        : null;
    default:
      return null;
  }
}
