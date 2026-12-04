import "server-only";

import type { Database } from "@/db";
import { getDb } from "@/db";

import { isSpotifyDeviceId, isSpotifyPlaylistId } from "./command";
import { getSpotifyConfig, type SpotifyConfig } from "./config";
import { decryptToken, SpotifyCryptoError } from "./crypto";
import {
  applyRefreshedTokens,
  invalidateSpotifyGeneration,
  readSpotifyConnection,
  recordRateLimit,
} from "./store";
import type {
  SpotifyCommandAction,
  SpotifyConnectDevice,
  SpotifyPlayerSnapshot,
  SpotifyPlaylistPage,
  SpotifyRepeatState,
} from "./types";

const PLAYLIST_SCOPE = "playlist-read-private";
export const SPOTIFY_SCOPES = `user-read-playback-state user-modify-playback-state ${PLAYLIST_SCOPE}`;
export const MAX_PLAYLIST_OFFSET = 100_000;
const PLAYLIST_PAGE_SIZE = 20;
export const EXTERNAL_TIMEOUT_MS = 5_000;
export const TOKEN_REFRESH_MARGIN_MS = 60_000;
export const DEFAULT_RETRY_AFTER_SECONDS = 30;

export class SpotifyApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(status: number, code: string, retryAfterSeconds?: number) {
    super(`Spotify error: ${code}`);
    this.name = "SpotifyApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

// Single-flight em memória para o processo único Node.js do skopia (por `userId:generation`).
type SpotifyAccess = { accessToken: string; generation: number; scope: string | null };
const inFlightRefreshes = new Map<string, Promise<SpotifyAccess>>();

// Reforço em memória do teto de rate limit por aplicação (Client ID), combinado com o banco.
let appRateLimitedUntilMs = 0;

export function resetSpotifyClientStateForTests(): void {
  inFlightRefreshes.clear();
  appRateLimitedUntilMs = 0;
}

export function parseRetryAfterSeconds(header: string | null): number {
  if (!header) return DEFAULT_RETRY_AFTER_SECONDS;
  const trimmed = header.trim();
  if (!/^\d+$/.test(trimmed)) return DEFAULT_RETRY_AFTER_SECONDS;
  const parsed = Number.parseInt(trimmed, 10);
  const maxSeconds = Math.floor((8.64e15 - Date.now()) / 1000);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= maxSeconds
    ? parsed
    : DEFAULT_RETRY_AFTER_SECONDS;
}

function assertNotRateLimited(dbRateLimitedUntil: Date | null, nowMs: number = Date.now()): void {
  const dbUntilMs = dbRateLimitedUntil ? dbRateLimitedUntil.getTime() : 0;
  const effectiveUntilMs = Math.max(appRateLimitedUntilMs, dbUntilMs);
  if (nowMs < effectiveUntilMs) {
    const remaining = Math.max(1, Math.ceil((effectiveUntilMs - nowMs) / 1000));
    throw new SpotifyApiError(429, "spotify_rate_limited", remaining);
  }
}

function hasScope(granted: string | null, required: string): boolean {
  const scopes = new Set(granted?.split(/\s+/));
  return required.split(" ").every((scope) => scopes.has(scope));
}

function assertPlaylistScope(access: SpotifyAccess): void {
  if (!hasScope(access.scope, PLAYLIST_SCOPE)) {
    throw new SpotifyApiError(403, "spotify_playlist_scope_required");
  }
}

function basicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString("base64")}`;
}

async function externalFetch(
  url: string,
  init: RequestInit,
  timeoutMs: number = EXTERNAL_TIMEOUT_MS,
): Promise<Response> {
  try {
    const response = await fetch(url, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status >= 300 && response.status < 400) {
      throw new SpotifyApiError(502, "spotify_unavailable");
    }
    return response;
  } catch (error) {
    if (error instanceof SpotifyApiError) throw error;
    throw new SpotifyApiError(502, "spotify_unavailable");
  }
}

export type TokenExchangeResult = {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  scope: string;
};

export async function exchangeAuthorizationCode(
  code: string,
  config: SpotifyConfig,
): Promise<TokenExchangeResult> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: config.redirectUri,
  });

  const response = await externalFetch(`${config.accountsUrl}/api/token`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(config.clientId, config.clientSecret),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new SpotifyApiError(502, "spotify_unavailable");
  }

  let json: Record<string, unknown>;
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }

  if (
    !json ||
    typeof json.access_token !== "string" ||
    !json.access_token ||
    typeof json.refresh_token !== "string" ||
    !json.refresh_token ||
    typeof json.expires_in !== "number" ||
    !Number.isFinite(json.expires_in) ||
    json.expires_in <= 0
  ) {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }

  const scope = typeof json.scope === "string" ? json.scope : null;
  if (scope === null || !hasScope(scope, SPOTIFY_SCOPES)) {
    throw new SpotifyApiError(403, "spotify_playlist_scope_required");
  }

  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresInSeconds: json.expires_in,
    scope,
  };
}

async function performTokenRefresh(
  params: {
    userId: string;
    generation: number;
    refreshToken: string;
    config: SpotifyConfig;
  },
  db: Database,
): Promise<SpotifyAccess> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: params.refreshToken,
  });

  assertNotRateLimited(null);
  const response = await externalFetch(`${params.config.accountsUrl}/api/token`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(params.config.clientId, params.config.clientSecret),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  await handleApiResponseErrors(response, params.userId, db);

  if (response.status === 400 || response.status === 401) {
    let errCode: unknown;
    try {
      const errBody = (await response.json()) as Record<string, unknown>;
      errCode = errBody.error;
    } catch {
      errCode = null;
    }
    if (response.status === 401 || errCode === "invalid_grant") {
      await invalidateSpotifyGeneration(params.userId, params.generation, db);
      throw new SpotifyApiError(403, "spotify_unauthorized");
    }
    throw new SpotifyApiError(502, "spotify_unavailable");
  }

  if (!response.ok) {
    throw new SpotifyApiError(502, "spotify_unavailable");
  }

  let json: Record<string, unknown>;
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }

  if (
    !json ||
    typeof json.access_token !== "string" ||
    !json.access_token ||
    typeof json.expires_in !== "number" ||
    !Number.isFinite(json.expires_in) ||
    json.expires_in <= 0
  ) {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }

  const nextRefreshToken =
    typeof json.refresh_token === "string" && json.refresh_token.length > 0
      ? json.refresh_token
      : params.refreshToken;

  const scope = typeof json.scope === "string" ? json.scope : undefined;
  const result = await applyRefreshedTokens(
    {
      userId: params.userId,
      expectedGeneration: params.generation,
      accessToken: json.access_token,
      refreshToken: nextRefreshToken,
      expiresInSeconds: json.expires_in,
      scope,
      encryptionKey: params.config.encryptionKey,
    },
    db,
  );

  if (!result.updated) {
    // A conexão foi desconectada ou substituída durante o refresh em voo:
    // verifica estado atual para não restaurar nem mascarar conexão mais recente.
    const current = await readSpotifyConnection(params.userId, db);
    if (!current || !current.accessTokenEnc) {
      throw new SpotifyApiError(403, "spotify_unauthorized");
    }
    try {
      return {
        accessToken: decryptToken(current.accessTokenEnc, params.config.encryptionKey),
        generation: current.generation,
        scope: current.scope,
      };
    } catch {
      throw new SpotifyApiError(403, "spotify_unauthorized");
    }
  }

  return { accessToken: json.access_token, generation: result.generation, scope: result.scope };
}

async function getValidAccessToken(
  userId: string,
  config: SpotifyConfig,
  db: Database,
  rejectedGeneration?: number,
): Promise<SpotifyAccess | null> {
  const conn = await readSpotifyConnection(userId, db);
  assertNotRateLimited(conn?.rateLimitedUntil ?? null);

  if (!conn || !conn.accessTokenEnc || !conn.refreshTokenEnc || !conn.expiresAt) {
    return null;
  }

  let accessToken: string;
  let refreshToken: string;
  try {
    accessToken = decryptToken(conn.accessTokenEnc, config.encryptionKey);
    refreshToken = decryptToken(conn.refreshTokenEnc, config.encryptionKey);
  } catch (error) {
    if (error instanceof SpotifyCryptoError) {
      await invalidateSpotifyGeneration(userId, conn.generation, db);
      throw new SpotifyApiError(403, "spotify_unauthorized");
    }
    throw error;
  }

  const needsRefresh =
    rejectedGeneration === conn.generation ||
    conn.expiresAt.getTime() <= Date.now() + TOKEN_REFRESH_MARGIN_MS;
  if (!needsRefresh) {
    return { accessToken, generation: conn.generation, scope: conn.scope };
  }

  const flightKey = `${userId}:${conn.generation}`;
  let promise = inFlightRefreshes.get(flightKey);
  if (!promise) {
    promise = performTokenRefresh(
      { userId, generation: conn.generation, refreshToken, config },
      db,
    ).finally(() => {
      inFlightRefreshes.delete(flightKey);
    });
    inFlightRefreshes.set(flightKey, promise);
  }

  return await promise;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function mapPlaybackPayload(raw: unknown): SpotifyPlayerSnapshot {
  const body = asRecord(raw);
  if (!body || typeof body.is_playing !== "boolean") {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }

  const item = asRecord(body.item);
  if (!item || typeof item.id !== "string" || typeof item.name !== "string") {
    return { status: "idle" };
  }

  const album = asRecord(item.album);
  const images = Array.isArray(album?.images) ? album.images : [];
  const firstImage = asRecord(images[0]);
  const albumArtUrl = typeof firstImage?.url === "string" ? firstImage.url : null;

  const artists = Array.isArray(item.artists)
    ? item.artists
        .map((entry) => asRecord(entry)?.name)
        .filter((name): name is string => typeof name === "string" && name.length > 0)
    : [];

  const externalUrls = asRecord(item.external_urls);
  const externalUrl = typeof externalUrls?.spotify === "string" ? externalUrls.spotify : null;

  const deviceObj = asRecord(body.device);
  const actionsObj = asRecord(body.actions);
  const disallowsObj = asRecord(actionsObj?.disallows);

  const repeatRaw = body.repeat_state;
  const repeatState: SpotifyRepeatState =
    repeatRaw === "track" || repeatRaw === "context" ? repeatRaw : "off";

  return {
    status: body.is_playing ? "playing" : "paused",
    progressMs: typeof body.progress_ms === "number" ? Math.max(0, body.progress_ms) : 0,
    shuffleState: Boolean(body.shuffle_state),
    repeatState,
    track: {
      id: item.id,
      name: item.name,
      artists,
      albumName: typeof album?.name === "string" ? album.name : "",
      albumArtUrl,
      durationMs: typeof item.duration_ms === "number" ? Math.max(0, item.duration_ms) : 0,
      externalUrl,
    },
    device: {
      id: typeof deviceObj?.id === "string" ? deviceObj.id : null,
      name: typeof deviceObj?.name === "string" ? deviceObj.name : "Spotify",
      type: typeof deviceObj?.type === "string" ? deviceObj.type : "Unknown",
      volumePercent:
        typeof deviceObj?.volume_percent === "number" ? deviceObj.volume_percent : null,
      supportsVolume: deviceObj?.supports_volume !== false,
      isRestricted: Boolean(deviceObj?.is_restricted),
    },
    disallows: {
      pausing: Boolean(disallowsObj?.pausing),
      resuming: Boolean(disallowsObj?.resuming),
      skippingPrev: Boolean(disallowsObj?.skipping_prev),
      skippingNext: Boolean(disallowsObj?.skipping_next),
      togglingShuffle: Boolean(disallowsObj?.toggling_shuffle),
      togglingRepeatContext: Boolean(disallowsObj?.toggling_repeat_context),
      togglingRepeatTrack: Boolean(disallowsObj?.toggling_repeat_track),
    },
  };
}

async function handleApiResponseErrors(
  response: Response,
  userId: string,
  db: Database,
): Promise<void> {
  if (response.status === 429) {
    const retryAfter = parseRetryAfterSeconds(response.headers.get("retry-after"));
    const now = new Date();
    appRateLimitedUntilMs = Math.max(appRateLimitedUntilMs, now.getTime() + retryAfter * 1000);
    const recorded = await recordRateLimit(userId, retryAfter, db, now);
    appRateLimitedUntilMs = Math.max(appRateLimitedUntilMs, recorded.getTime());
    const remaining = Math.max(1, Math.ceil((appRateLimitedUntilMs - Date.now()) / 1000));
    throw new SpotifyApiError(429, "spotify_rate_limited", remaining);
  }
}

async function readSpotifyApi(
  userId: string,
  path: string,
  db: Database,
  config: SpotifyConfig | null,
  requiresPlaylistScope = false,
): Promise<Response | null> {
  if (!config) throw new SpotifyApiError(503, "spotify_not_configured");
  const apiUrl = config.apiUrl;

  const tokenInfo = await getValidAccessToken(userId, config, db);
  if (!tokenInfo) return null;

  function read(access: SpotifyAccess) {
    assertNotRateLimited(null);
    if (requiresPlaylistScope) assertPlaylistScope(access);
    return externalFetch(`${apiUrl}${path}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${access.accessToken}` },
    });
  }

  let response = await read(tokenInfo);
  if (response.status === 401) {
    const refreshed = await getValidAccessToken(userId, config, db, tokenInfo.generation);
    if (!refreshed) throw new SpotifyApiError(403, "spotify_unauthorized");
    response = await read(refreshed);
    if (response.status === 401) {
      await invalidateSpotifyGeneration(userId, refreshed.generation, db);
      throw new SpotifyApiError(403, "spotify_unauthorized");
    }
  }

  await handleApiResponseErrors(response, userId, db);

  if (response.status === 403) throw new SpotifyApiError(403, "spotify_restricted");
  if (!response.ok) throw new SpotifyApiError(502, "spotify_unavailable");
  return response;
}

async function readApiJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }
}

export async function getSpotifyPlayerState(
  userId: string,
  db: Database = getDb(),
  config: SpotifyConfig | null = getSpotifyConfig(),
): Promise<SpotifyPlayerSnapshot> {
  const response = await readSpotifyApi(userId, "/v1/me/player", db, config);
  if (!response) return { status: "disconnected" };
  if (response.status === 204) return { status: "idle" };
  return mapPlaybackPayload(await readApiJson(response));
}

export async function listSpotifyPlaylists(
  userId: string,
  offset: number,
  db: Database = getDb(),
  config: SpotifyConfig | null = getSpotifyConfig(),
): Promise<SpotifyPlaylistPage> {
  const response = await readSpotifyApi(
    userId,
    `/v1/me/playlists?limit=${PLAYLIST_PAGE_SIZE}&offset=${offset}`,
    db,
    config,
    true,
  );
  if (!response) throw new SpotifyApiError(403, "spotify_unauthorized");
  const payload = asRecord(await readApiJson(response));
  if (
    !Array.isArray(payload?.items) ||
    !(payload.next === null || typeof payload.next === "string")
  ) {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }
  const items = payload.items.map((raw: unknown) => {
    const item = asRecord(raw);
    if (!item || !isSpotifyPlaylistId(item.id) || typeof item.name !== "string") {
      throw new SpotifyApiError(502, "spotify_invalid_response");
    }
    return { id: item.id, name: item.name };
  });
  const next = offset + PLAYLIST_PAGE_SIZE;
  return { items, nextOffset: payload.next && next <= MAX_PLAYLIST_OFFSET ? next : null };
}

export async function listSpotifyDevices(
  userId: string,
  db: Database = getDb(),
  config: SpotifyConfig | null = getSpotifyConfig(),
): Promise<{ devices: SpotifyConnectDevice[] }> {
  const response = await readSpotifyApi(userId, "/v1/me/player/devices", db, config);
  if (!response) throw new SpotifyApiError(403, "spotify_unauthorized");
  const payload = asRecord(await readApiJson(response));
  if (!Array.isArray(payload?.devices)) throw new SpotifyApiError(502, "spotify_invalid_response");
  const devices = payload.devices.map((raw: unknown) => {
    const device = asRecord(raw);
    if (
      !device ||
      !(device.id === null || typeof device.id === "string") ||
      typeof device.name !== "string" ||
      typeof device.is_active !== "boolean" ||
      typeof device.is_restricted !== "boolean"
    ) {
      throw new SpotifyApiError(502, "spotify_invalid_response");
    }
    return {
      id: isSpotifyDeviceId(device.id) ? device.id : null,
      name: device.name,
      isActive: device.is_active,
      isRestricted: device.is_restricted,
    };
  });
  return { devices };
}

function buildCommandRequest(
  command: SpotifyCommandAction,
  apiUrl: string,
): { url: string; method: "PUT" | "POST"; body?: Record<string, unknown> } {
  switch (command.action) {
    case "play":
      return { url: `${apiUrl}/v1/me/player/play`, method: "PUT" };
    case "pause":
      return { url: `${apiUrl}/v1/me/player/pause`, method: "PUT" };
    case "next":
      return { url: `${apiUrl}/v1/me/player/next`, method: "POST" };
    case "previous":
      return { url: `${apiUrl}/v1/me/player/previous`, method: "POST" };
    case "shuffle":
      return {
        url: `${apiUrl}/v1/me/player/shuffle?state=${command.state ? "true" : "false"}`,
        method: "PUT",
      };
    case "repeat":
      return {
        url: `${apiUrl}/v1/me/player/repeat?state=${encodeURIComponent(command.state)}`,
        method: "PUT",
      };
    case "volume":
      return {
        url: `${apiUrl}/v1/me/player/volume?volume_percent=${command.percent}`,
        method: "PUT",
      };
    case "play_playlist":
      return {
        url: `${apiUrl}/v1/me/player/play?${new URLSearchParams({ device_id: command.deviceId })}`,
        method: "PUT",
        body: { context_uri: `spotify:playlist:${command.playlistId}` },
      };
    case "transfer_playback":
      return {
        url: `${apiUrl}/v1/me/player`,
        method: "PUT",
        body: { device_ids: [command.deviceId], play: false },
      };
  }
}

export async function executeSpotifyCommand(
  userId: string,
  command: SpotifyCommandAction,
  db: Database = getDb(),
  config: SpotifyConfig | null = getSpotifyConfig(),
): Promise<void> {
  if (!config) throw new SpotifyApiError(503, "spotify_not_configured");

  const tokenInfo = await getValidAccessToken(userId, config, db);
  if (!tokenInfo) throw new SpotifyApiError(403, "spotify_unauthorized");
  assertNotRateLimited(null);
  if (command.action === "play_playlist") assertPlaylistScope(tokenInfo);

  const req = buildCommandRequest(command, config.apiUrl);
  const headers = new Headers({ Authorization: `Bearer ${tokenInfo.accessToken}` });
  if (req.body) headers.set("Content-Type", "application/json");

  // Nunca repete automaticamente comandos de mutação (next, previous, etc.) após timeout/erro.
  const response = await externalFetch(req.url, {
    method: req.method,
    headers,
    body: req.body ? JSON.stringify(req.body) : undefined,
  });

  await handleApiResponseErrors(response, userId, db);

  if (response.status === 401) {
    await invalidateSpotifyGeneration(userId, tokenInfo.generation, db);
    throw new SpotifyApiError(403, "spotify_unauthorized");
  }

  if (response.status === 403) {
    throw new SpotifyApiError(403, "spotify_restricted");
  }

  if (response.status === 404) {
    const explicitTarget =
      command.action === "play_playlist" || command.action === "transfer_playback";
    throw new SpotifyApiError(
      404,
      explicitTarget ? "spotify_target_unavailable" : "no_active_device",
    );
  }

  if (!response.ok) {
    throw new SpotifyApiError(502, "spotify_unavailable");
  }
}
