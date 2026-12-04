// Busca e comandos do Spotify no navegador (ADR 0007): traduz 401/403 para
// `SpotifyUnauthorizedError` com `origin: "session" | "integration"`.

import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import type {
  SpotifyCommandAction,
  SpotifyConnectDevice,
  SpotifyPlayerSnapshot,
  SpotifyPlaylistPage,
} from "./types";

export class SpotifyUnauthorizedError extends UnauthorizedError {
  readonly origin: "session" | "integration";

  constructor(origin: "session" | "integration") {
    super();
    this.name = "SpotifyUnauthorizedError";
    this.origin = origin;
  }
}

export class SpotifyFetchError extends Error {
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(code: string, retryAfterSeconds?: number) {
    super(`Falha ao consultar Spotify: ${code}`);
    this.name = "SpotifyFetchError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function fetchSpotifyJson(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  if (response.status === 401) throw new SpotifyUnauthorizedError("session");

  const body = await readJson(response);
  if (response.status === 403) {
    if (body?.error === "spotify_unauthorized") {
      throw new SpotifyUnauthorizedError("integration");
    }
    const code = typeof body?.error === "string" ? body.error : "forbidden";
    throw new SpotifyFetchError(code);
  }

  if (response.status !== 200) {
    const code = typeof body?.error === "string" ? body.error : "unknown";
    const retryAfter =
      typeof body?.retryAfterSeconds === "number" ? body.retryAfterSeconds : undefined;
    throw new SpotifyFetchError(code, retryAfter);
  }

  if (!body) throw new SpotifyFetchError("invalid_body");
  return body;
}

export async function fetchSpotifyPlayer(signal: AbortSignal): Promise<SpotifyPlayerSnapshot> {
  const body = await fetchSpotifyJson("/api/spotify/player", signal);
  if (
    !body ||
    (body.status !== "disconnected" &&
      body.status !== "idle" &&
      body.status !== "playing" &&
      body.status !== "paused")
  ) {
    throw new SpotifyFetchError("invalid_body");
  }

  return body as SpotifyPlayerSnapshot;
}

export async function fetchSpotifyPlaylists(
  signal: AbortSignal,
  offset: number,
): Promise<SpotifyPlaylistPage> {
  const body = await fetchSpotifyJson(`/api/spotify/playlists?offset=${offset}`, signal);
  if (
    !Array.isArray(body.items) ||
    !(body.nextOffset === null || Number.isInteger(body.nextOffset))
  ) {
    throw new SpotifyFetchError("invalid_body");
  }
  return body as SpotifyPlaylistPage;
}

export async function fetchSpotifyDevices(signal: AbortSignal): Promise<SpotifyConnectDevice[]> {
  const body = await fetchSpotifyJson("/api/spotify/player/devices", signal);
  if (!Array.isArray(body.devices)) throw new SpotifyFetchError("invalid_body");
  return body.devices as SpotifyConnectDevice[];
}

export type SpotifyCommandResult =
  { ok: true } | { ok: false; status: number; code: string; retryAfterSeconds?: number };

export async function sendSpotifyCommand(
  command: SpotifyCommandAction,
): Promise<SpotifyCommandResult> {
  let response: Response;
  try {
    response = await fetch("/api/spotify/player/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
    });
  } catch {
    return { ok: false, status: 0, code: "network_error" };
  }

  const body = await readJson(response);
  if (response.status === 200) {
    return body?.ok === true
      ? { ok: true }
      : { ok: false, status: 200, code: "command_unconfirmed" };
  }
  const code = typeof body?.error === "string" ? body.error : "unknown";
  const retryAfterSeconds =
    typeof body?.retryAfterSeconds === "number" ? body.retryAfterSeconds : undefined;
  return { ok: false, status: response.status, code, retryAfterSeconds };
}

export async function disconnectSpotifyAccount(): Promise<{ ok: boolean; error?: string }> {
  let response: Response;
  try {
    response = await fetch("/api/spotify/auth", { method: "DELETE" });
  } catch {
    return { ok: false, error: "network_error" };
  }
  if (response.status === 200) return { ok: true };
  const body = await readJson(response);
  return {
    ok: false,
    error: typeof body?.error === "string" ? body.error : "unknown",
  };
}
