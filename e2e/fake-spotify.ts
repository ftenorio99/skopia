import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

import type { FakeSpotifyCall, FakeSpotifyDevice, FakeSpotifyState } from "./spotify";

// Spotify falso do E2E (SPEC-39): simula Accounts (/authorize, /api/token) e Web API
// (/v1/me/player e controles) na porta FAKE_SPOTIFY_PORT. Sem dependências externas.

const port = Number(process.env.FAKE_SPOTIFY_PORT);
if (!port) throw new Error("Defina FAKE_SPOTIFY_PORT");

type State = FakeSpotifyState & {
  authorizeOutcome: "allow" | "deny";
  tokenStatus: number;
  tokenError?: string;
  playerStatus: number;
  retryAfter?: string;
  isPlaying: boolean;
  volumePercent: number | null;
  supportsVolume: boolean;
  shuffleState: boolean;
  repeatState: "off" | "track" | "context";
  commandStatus: number;
  commandError?: string;
};

const defaultDevices: FakeSpotifyDevice[] = [
  { id: "device-1", name: "Mesa", is_restricted: false },
  { id: "device-2", name: "Sala", is_restricted: false },
  { id: "device-3", name: "Convidado", is_restricted: true },
  { id: null, name: "Sem identificação", is_restricted: false },
];

const defaultState = (): State => ({
  authorizeOutcome: "allow",
  tokenStatus: 200,
  playerStatus: 200,
  isPlaying: true,
  volumePercent: 63,
  supportsVolume: true,
  shuffleState: false,
  repeatState: "off",
  commandStatus: 204,
  activeDeviceId: "device-1",
  tokenScope: "user-read-playback-state user-modify-playback-state playlist-read-private",
  devices: defaultDevices,
  playlists: { 0: { items: [{ id: "PrivateMix1", name: "Minha playlist privada" }] } },
});

let state: State = defaultState();
let calls: FakeSpotifyCall[] = [];
const held = new Map<string, { done: Promise<void>; release: () => void }>();

function respondWithError(response: ServerResponse, status: number) {
  const headers = status === 429 ? { "Retry-After": state.retryAfter ?? "30" } : {};
  return sendJson(response, status, { error: { status } }, headers as Record<string, string>);
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  response.writeHead(status, { "Content-Type": "application/json", ...headers });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<string> {
  let text = "";
  request.setEncoding("utf8");
  for await (const chunk of request) text += chunk;
  return text;
}

const SYNTHETIC_ALBUM_ART =
  "data:image/svg+xml;base64," +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">' +
      '<rect width="128" height="128" fill="#161616"/>' +
      '<rect x="6" y="6" width="116" height="116" rx="10" fill="none" stroke="#1DB954" stroke-width="4"/>' +
      '<circle cx="64" cy="64" r="34" fill="#1DB954" fill-opacity="0.22" stroke="#1DB954" stroke-width="3"/>' +
      '<circle cx="64" cy="64" r="10" fill="#eeeeee"/>' +
      "</svg>",
    "utf8",
  ).toString("base64");

async function handle(request: IncomingMessage, response: ServerResponse) {
  const method = request.method ?? "GET";
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const path = url.pathname;

  if (path === "/__control/state" && method === "POST") {
    const body = JSON.parse(await readBody(request)) as Partial<State>;
    state = { ...defaultState(), ...body };
    return sendJson(response, 200, {});
  }
  if (path === "/__control/calls") {
    return sendJson(response, 200, calls);
  }
  if (path === "/__control/hold" || path === "/__control/release") {
    const body = JSON.parse(await readBody(request)) as { path: string };
    if (path.endsWith("/hold") && !held.has(body.path)) {
      const { promise, resolve } = Promise.withResolvers<void>();
      held.set(body.path, { done: promise, release: resolve });
    } else if (path.endsWith("/release")) {
      held.get(body.path)?.release();
      held.delete(body.path);
    }
    return sendJson(response, 200, {});
  }
  if (path === "/__control/reset" && method === "POST") {
    for (const item of held.values()) item.release();
    held.clear();
    state = defaultState();
    calls = [];
    return sendJson(response, 200, {});
  }

  const commandBody =
    method === "PUT" && (path === "/v1/me/player" || path === "/v1/me/player/play")
      ? await readBody(request)
      : "";
  const payload: unknown = commandBody ? JSON.parse(commandBody) : undefined;
  calls.push({ method, path, query: url.search, body: payload });
  await held.get(path)?.done;

  if (path === "/authorize" && method === "GET") {
    const redirectUri = url.searchParams.get("redirect_uri");
    const oauthState = url.searchParams.get("state") ?? "";
    if (!redirectUri) {
      return sendJson(response, 400, { error: "missing_redirect_uri" });
    }
    const target = new URL(redirectUri);
    target.searchParams.set("state", oauthState);
    if (state.authorizeOutcome === "deny") {
      target.searchParams.set("error", "access_denied");
    } else {
      target.searchParams.set("code", "fake-auth-code-123");
    }
    response.writeHead(302, { Location: target.toString() });
    response.end();
    return;
  }

  if (path === "/api/token" && method === "POST") {
    await readBody(request);
    if (state.tokenStatus === 429) return respondWithError(response, 429);
    if (state.tokenStatus !== 200) {
      return sendJson(response, state.tokenStatus, { error: state.tokenError ?? "invalid_grant" });
    }
    return sendJson(response, 200, {
      access_token: "fake-access-token",
      token_type: "Bearer",
      scope: state.tokenScope ?? undefined,
      expires_in: 3600,
      refresh_token: "fake-refresh-token",
    });
  }

  if (path === "/v1/me/playlists" && method === "GET") {
    const page = state.playlists?.[Number(url.searchParams.get("offset"))];
    if (page?.status && page.status !== 200) return respondWithError(response, page.status);
    return sendJson(response, 200, { items: page?.items ?? [], next: page?.next ?? null });
  }

  if (path === "/v1/me/player/devices" && method === "GET") {
    if (state.devicesStatus && state.devicesStatus !== 200) {
      return respondWithError(response, state.devicesStatus);
    }
    return sendJson(response, 200, {
      devices:
        state.devices?.map((device) => ({
          ...device,
          is_active: device.id !== null && device.id === state.activeDeviceId,
        })) ?? [],
    });
  }

  if (path === "/v1/me/player" && method === "GET") {
    if (state.playerStatus === 429) {
      response.writeHead(429, { "Retry-After": state.retryAfter ?? "30" });
      response.end();
      return;
    }
    if (state.playerStatus === 204) {
      response.writeHead(204);
      response.end();
      return;
    }
    if (state.playerStatus !== 200) {
      return sendJson(response, state.playerStatus, { error: { status: state.playerStatus } });
    }
    return sendJson(response, 200, {
      is_playing: state.isPlaying,
      progress_ms: 65_000,
      shuffle_state: state.shuffleState,
      repeat_state: state.repeatState,
      item: {
        id: "track-fake-1",
        name: state.trackName ?? "Midnight City",
        duration_ms: 243_000,
        artists: (state.artistNames ?? ["M83"]).map((name) => ({ name })),
        album: {
          name: "Hurry Up, We're Dreaming",
          images: state.albumArt === false ? [] : [{ url: SYNTHETIC_ALBUM_ART }],
        },
        external_urls: { spotify: "https://open.spotify.com/track/1" },
      },
      device: {
        id: state.activeDeviceId,
        name: state.devices?.find((device) => device.id === state.activeDeviceId)?.name ?? "Mesa",
        type: "Speaker",
        volume_percent: state.volumePercent,
        supports_volume: state.supportsVolume,
        is_restricted: false,
      },
      actions: { disallows: {} },
    });
  }

  if (path.startsWith("/v1/me/player/") || (path === "/v1/me/player" && method === "PUT")) {
    if (state.commandStatus === 429) {
      response.writeHead(429, { "Retry-After": state.retryAfter ?? "30" });
      response.end();
      return;
    }
    if (state.commandStatus >= 400) {
      return sendJson(response, state.commandStatus, {
        error: { status: state.commandStatus, reason: state.commandError ?? "ERROR" },
      });
    }
    if (path === "/v1/me/player") {
      const body = payload as { device_ids: string[] };
      if (!state.delayActiveDevice) state.activeDeviceId = body.device_ids[0];
    }
    if (path === "/v1/me/player/play") {
      state.isPlaying = true;
      state.activeDeviceId = url.searchParams.get("device_id") ?? state.activeDeviceId;
      if (payload) state.playerStatus = 200;
    }
    if (path === "/v1/me/player/pause") state.isPlaying = false;
    if (path === "/v1/me/player/volume") {
      const pct = Number(url.searchParams.get("volume_percent"));
      if (Number.isInteger(pct)) state.volumePercent = pct;
    }
    if (path === "/v1/me/player/shuffle") {
      state.shuffleState = url.searchParams.get("state") === "true";
    }
    if (path === "/v1/me/player/repeat") {
      const rep = url.searchParams.get("state");
      if (rep === "off" || rep === "track" || rep === "context") state.repeatState = rep;
    }
    response.writeHead(204);
    response.end();
    return;
  }

  sendJson(response, 404, { error: "not_found" });
}

const server = createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: "internal" });
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Spotify falso em http://127.0.0.1:${port}`);
});
