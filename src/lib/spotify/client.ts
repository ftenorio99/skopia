import "server-only";

import type { Database } from "@/db";
import { getDb } from "@/db";

import { getSpotifyConfig, type SpotifyConfig } from "./config";
import { decryptToken, SpotifyCryptoError } from "./crypto";
import {
  applyRefreshedTokens,
  invalidateSpotifyGeneration,
  readSpotifyConnection,
  recordRateLimit,
} from "./store";
import type { SpotifyCommandAction, SpotifyPlayerSnapshot, SpotifyRepeatState } from "./types";

export const SPOTIFY_SCOPES = "user-read-playback-state user-modify-playback-state";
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
const inFlightRefreshes = new Map<string, Promise<{ accessToken: string; generation: number }>>();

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
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_RETRY_AFTER_SECONDS;
}

function assertNotRateLimited(dbRateLimitedUntil: Date | null, nowMs: number = Date.now()): void {
  const dbUntilMs = dbRateLimitedUntil ? dbRateLimitedUntil.getTime() : 0;
  const effectiveUntilMs = Math.max(appRateLimitedUntilMs, dbUntilMs);
  if (nowMs < effectiveUntilMs) {
    const remaining = Math.max(1, Math.ceil((effectiveUntilMs - nowMs) / 1000));
    throw new SpotifyApiError(429, "spotify_rate_limited", remaining);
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
    typeof json.access_token !== "string" ||
    typeof json.refresh_token !== "string" ||
    typeof json.expires_in !== "number" ||
    !Number.isFinite(json.expires_in) ||
    json.expires_in <= 0
  ) {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }

  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresInSeconds: json.expires_in,
    scope: typeof json.scope === "string" ? json.scope : SPOTIFY_SCOPES,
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
): Promise<{ accessToken: string; generation: number }> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: params.refreshToken,
  });

  const response = await externalFetch(`${params.config.accountsUrl}/api/token`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(params.config.clientId, params.config.clientSecret),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (response.status === 429) {
    const retryAfter = parseRetryAfterSeconds(response.headers.get("retry-after"));
    const recorded = await recordRateLimit(params.userId, retryAfter, db);
    appRateLimitedUntilMs = Math.max(appRateLimitedUntilMs, recorded.getTime());
    throw new SpotifyApiError(429, "spotify_rate_limited", retryAfter);
  }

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
    typeof json.access_token !== "string" ||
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

  const result = await applyRefreshedTokens(
    {
      userId: params.userId,
      expectedGeneration: params.generation,
      accessToken: json.access_token,
      refreshToken: nextRefreshToken,
      expiresInSeconds: json.expires_in,
      scope: typeof json.scope === "string" ? json.scope : undefined,
      encryptionKey: params.config.encryptionKey,
    },
    db,
  );

  if (!result.updated || result.generation === undefined) {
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
      };
    } catch {
      throw new SpotifyApiError(403, "spotify_unauthorized");
    }
  }

  return { accessToken: json.access_token, generation: result.generation };
}

async function getValidAccessToken(
  userId: string,
  config: SpotifyConfig,
  db: Database,
  forceRefresh: boolean = false,
): Promise<{ accessToken: string; generation: number } | null> {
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
    forceRefresh || conn.expiresAt.getTime() <= Date.now() + TOKEN_REFRESH_MARGIN_MS;
  if (!needsRefresh) {
    return { accessToken, generation: conn.generation };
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
    const recorded = await recordRateLimit(userId, retryAfter, db);
    appRateLimitedUntilMs = Math.max(appRateLimitedUntilMs, recorded.getTime());
    throw new SpotifyApiError(429, "spotify_rate_limited", retryAfter);
  }
}

export async function getSpotifyPlayerState(
  userId: string,
  db: Database = getDb(),
  config: SpotifyConfig | null = getSpotifyConfig(),
): Promise<SpotifyPlayerSnapshot> {
  if (!config) throw new SpotifyApiError(503, "spotify_not_configured");

  const tokenInfo = await getValidAccessToken(userId, config, db, false);
  if (!tokenInfo) return { status: "disconnected" };

  let response = await externalFetch(`${config.apiUrl}/v1/me/player`, {
    method: "GET",
    headers: { Authorization: `Bearer ${tokenInfo.accessToken}` },
  });

  if (response.status === 401) {
    const refreshed = await getValidAccessToken(userId, config, db, true);
    if (!refreshed) throw new SpotifyApiError(403, "spotify_unauthorized");
    response = await externalFetch(`${config.apiUrl}/v1/me/player`, {
      method: "GET",
      headers: { Authorization: `Bearer ${refreshed.accessToken}` },
    });
    if (response.status === 401) {
      await invalidateSpotifyGeneration(userId, refreshed.generation, db);
      throw new SpotifyApiError(403, "spotify_unauthorized");
    }
  }

  await handleApiResponseErrors(response, userId, db);

  if (response.status === 204) return { status: "idle" };
  if (response.status === 403) throw new SpotifyApiError(403, "spotify_restricted");
  if (!response.ok) throw new SpotifyApiError(502, "spotify_unavailable");

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new SpotifyApiError(502, "spotify_invalid_response");
  }

  return mapPlaybackPayload(json);
}

function buildCommandRequest(
  command: SpotifyCommandAction,
  apiUrl: string,
): { url: string; method: "PUT" | "POST" } {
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
  }
}

export async function executeSpotifyCommand(
  userId: string,
  command: SpotifyCommandAction,
  db: Database = getDb(),
  config: SpotifyConfig | null = getSpotifyConfig(),
): Promise<void> {
  if (!config) throw new SpotifyApiError(503, "spotify_not_configured");

  const tokenInfo = await getValidAccessToken(userId, config, db, false);
  if (!tokenInfo) throw new SpotifyApiError(403, "spotify_unauthorized");

  const req = buildCommandRequest(command, config.apiUrl);

  // Nunca repete automaticamente comandos de mutação (next, previous, etc.) após timeout/erro.
  const response = await externalFetch(req.url, {
    method: req.method,
    headers: { Authorization: `Bearer ${tokenInfo.accessToken}` },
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
    throw new SpotifyApiError(404, "no_active_device");
  }

  if (!response.ok) {
    throw new SpotifyApiError(502, "spotify_unavailable");
  }
}
