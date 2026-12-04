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

export function isSpotifyPlaylistId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && !/[^A-Za-z0-9]/.test(value);
}

export function isSpotifyDeviceId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.trim() === value &&
    !Array.from(value).some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || (code >= 127 && code <= 159);
    })
  );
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
    case "play_playlist":
      return isSpotifyPlaylistId(body.playlistId) && isSpotifyDeviceId(body.deviceId)
        ? { action: "play_playlist", playlistId: body.playlistId, deviceId: body.deviceId }
        : null;
    case "transfer_playback":
      return isSpotifyDeviceId(body.deviceId)
        ? { action: "transfer_playback", deviceId: body.deviceId }
        : null;
    default:
      return null;
  }
}

export async function readSpotifyCommand(request: Request): Promise<SpotifyCommandAction | null> {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (type !== "application/json" || declared > MAX_COMMAND_BODY_BYTES || !request.body) {
    return null;
  }
  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_COMMAND_BODY_BYTES);
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (size + chunk.value.byteLength > bytes.byteLength) {
        void reader.cancel().catch(() => {});
        return null;
      }
      bytes.set(chunk.value, size);
      size += chunk.value.byteLength;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size));
    return parseSpotifyCommand(JSON.parse(text));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
