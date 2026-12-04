import { randomBytes } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { getDb } from "@/db";
import { user } from "@/db/schema";
import { resetAuthTables } from "@/test/db";

import {
  executeSpotifyCommand,
  getSpotifyPlayerState,
  listSpotifyDevices,
  listSpotifyPlaylists,
  SPOTIFY_SCOPES,
  parseRetryAfterSeconds,
  resetSpotifyClientStateForTests,
  SpotifyApiError,
} from "./client";
import type { SpotifyConfig } from "./config";
import { decryptToken } from "./crypto";
import * as store from "./store";
import {
  consumeOAuthState,
  createOAuthState,
  readSpotifyConnection,
  saveOAuthTokens,
} from "./store";

const USER_ID = "user-client-1";
const SESSION_ID = "session-client-1";
const ENC_KEY = randomBytes(32);

const TEST_CONFIG: SpotifyConfig = {
  clientId: "cid",
  clientSecret: "csec",
  redirectUri: "http://127.0.0.1:3001/api/spotify/auth/callback",
  encryptionKey: ENC_KEY,
  accountsUrl: "http://127.0.0.1:3104",
  apiUrl: "http://127.0.0.1:3104",
};

const LEGACY_SCOPES = "user-read-playback-state user-modify-playback-state";

async function seedConnectedUser(
  expiresInSeconds = 3600,
  scope = LEGACY_SCOPES,
  accessToken = "initial-access",
) {
  const db = getDb();
  const { state, expectedGeneration } = await createOAuthState(USER_ID, SESSION_ID, "panel", db);
  await consumeOAuthState(state, USER_ID, SESSION_ID, db);
  await saveOAuthTokens(
    {
      userId: USER_ID,
      expectedGeneration,
      accessToken,
      refreshToken: "initial-refresh",
      expiresInSeconds,
      scope,
      encryptionKey: ENC_KEY,
    },
    db,
  );
}

beforeEach(async () => {
  resetSpotifyClientStateForTests();
  await resetAuthTables();
  await getDb().insert(user).values({ id: USER_ID, name: USER_ID, email: "c@exemplo.com" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cliente Spotify (single-flight, 204, 429, invalid_grant, sem retry)", () => {
  test("parseRetryAfterSeconds trata válido, ausente e inválido", () => {
    expect(parseRetryAfterSeconds("45")).toBe(45);
    expect(parseRetryAfterSeconds(null)).toBe(30);
    expect(parseRetryAfterSeconds("0")).toBe(30);
    expect(parseRetryAfterSeconds("abc")).toBe(30);
  });

  test("204 No Content retorna idle e não é erro de autenticação", async () => {
    await seedConnectedUser(3600);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );

    const state = await getSpotifyPlayerState(USER_ID, getDb(), TEST_CONFIG);
    expect(state).toEqual({ status: "idle" });
  });

  test("single-flight deduplica refresh concorrente dentro do processo e preserva refresh_token omitido", async () => {
    await seedConnectedUser(10); // expira em 10 s (< margem de 60 s) -> exige refresh
    let tokenCalls = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith("/api/token")) {
          tokenCalls += 1;
          await new Promise((r) => setTimeout(r, 20));
          return new Response(
            JSON.stringify({
              access_token: "fresh-access",
              expires_in: 3600,
              // refresh_token omitido propositalmente: deve preservar "initial-refresh"
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(null, { status: 204 });
      }),
    );

    const [r1, r2] = await Promise.all([
      getSpotifyPlayerState(USER_ID, getDb(), TEST_CONFIG),
      getSpotifyPlayerState(USER_ID, getDb(), TEST_CONFIG),
    ]);

    expect(r1).toEqual({ status: "idle" });
    expect(r2).toEqual({ status: "idle" });
    expect(tokenCalls).toBe(1);

    const conn = await readSpotifyConnection(USER_ID, getDb());
    expect(decryptToken(conn!.accessTokenEnc!, ENC_KEY)).toBe("fresh-access");
    expect(decryptToken(conn!.refreshTokenEnc!, ENC_KEY)).toBe("initial-refresh");
  });

  test("invalid_grant limpa geração atual e responde 403 spotify_unauthorized", async () => {
    await seedConnectedUser(10);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "invalid_grant" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    await expect(getSpotifyPlayerState(USER_ID, getDb(), TEST_CONFIG)).rejects.toMatchObject({
      status: 403,
      code: "spotify_unauthorized",
    });

    const conn = await readSpotifyConnection(USER_ID, getDb());
    expect(conn?.accessTokenEnc).toBeNull();
  });

  test("429 bloqueia novas requisições antes de chamar Spotify e respeita Retry-After", async () => {
    await seedConnectedUser(3600);
    let apiCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        apiCalls += 1;
        return new Response(null, { status: 429, headers: { "Retry-After": "42" } });
      }),
    );

    await expect(getSpotifyPlayerState(USER_ID, getDb(), TEST_CONFIG)).rejects.toMatchObject({
      status: 429,
      code: "spotify_rate_limited",
      retryAfterSeconds: 42,
    });
    expect(apiCalls).toBe(1);

    // Nova leitura e novo comando são barrados antes de chamar fetch!
    await expect(getSpotifyPlayerState(USER_ID, getDb(), TEST_CONFIG)).rejects.toBeInstanceOf(
      SpotifyApiError,
    );
    await expect(
      executeSpotifyCommand(USER_ID, { action: "next" }, getDb(), TEST_CONFIG),
    ).rejects.toMatchObject({ status: 429, code: "spotify_rate_limited" });
    expect(apiCalls).toBe(1);
  });

  test("comandos next/previous nunca são repetidos após timeout/erro e 404 vira no_active_device", async () => {
    await seedConnectedUser(3600);
    let commandCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        commandCalls += 1;
        throw new Error("network timeout");
      }),
    );

    await expect(
      executeSpotifyCommand(USER_ID, { action: "next" }, getDb(), TEST_CONFIG),
    ).rejects.toMatchObject({ status: 502, code: "spotify_unavailable" });
    expect(commandCalls).toBe(1);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    await expect(
      executeSpotifyCommand(USER_ID, { action: "previous" }, getDb(), TEST_CONFIG),
    ).rejects.toMatchObject({ status: 404, code: "no_active_device" });
  });

  test("rejeita redirecionamento 3xx externo com 502 spotify_unavailable", async () => {
    await seedConnectedUser(3600);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(null, { status: 302, headers: { location: "https://evil.example" } }),
      ),
    );

    await expect(getSpotifyPlayerState(USER_ID, getDb(), TEST_CONFIG)).rejects.toMatchObject({
      status: 502,
      code: "spotify_unavailable",
    });
  });

  test("reprodução corrida A (GET /api/spotify/player): 401 do token A após reconexão não apaga token B", async () => {
    const db = getDb();
    await seedConnectedUser(3600);

    let reconnected = false;
    const origApply = store.applyRefreshedTokens;
    vi.spyOn(store, "applyRefreshedTokens").mockImplementationOnce(async (params, targetDb) => {
      const res = await origApply(params, targetDb);
      const oauth = await createOAuthState(USER_ID, SESSION_ID, "panel", db);
      await consumeOAuthState(oauth.state, USER_ID, SESSION_ID, db);
      await saveOAuthTokens(
        {
          userId: USER_ID,
          expectedGeneration: oauth.expectedGeneration,
          accessToken: "token-B",
          refreshToken: "refresh-B",
          expiresInSeconds: 3600,
          scope: "user-read-playback-state user-modify-playback-state",
          encryptionKey: ENC_KEY,
        },
        db,
      );
      reconnected = true;
      return res;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/api/token")) {
          return new Response(JSON.stringify({ access_token: "token-A", expires_in: 3600 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        const auth = new Headers(init?.headers).get("Authorization");
        if (auth === "Bearer initial-access" || auth === "Bearer token-A") {
          return new Response(null, { status: 401 });
        }
        return new Response(null, { status: 204 });
      }),
    );

    await getSpotifyPlayerState(USER_ID, db, TEST_CONFIG).catch(() => {});

    expect(reconnected).toBe(true);
    const afterConn = await readSpotifyConnection(USER_ID, db);
    expect(afterConn?.accessTokenEnc).not.toBeNull();
    expect(decryptToken(afterConn!.accessTokenEnc!, ENC_KEY)).toBe("token-B");
  });

  test("reprodução corrida B (POST /api/spotify/player/command): 401 do token A após reconexão não apaga token B", async () => {
    const db = getDb();
    await seedConnectedUser(10);

    const origApply = store.applyRefreshedTokens;
    vi.spyOn(store, "applyRefreshedTokens").mockImplementationOnce(async (params, targetDb) => {
      const res = await origApply(params, targetDb);
      const oauth = await createOAuthState(USER_ID, SESSION_ID, "panel", db);
      await consumeOAuthState(oauth.state, USER_ID, SESSION_ID, db);
      await saveOAuthTokens(
        {
          userId: USER_ID,
          expectedGeneration: oauth.expectedGeneration,
          accessToken: "token-B",
          refreshToken: "refresh-B",
          expiresInSeconds: 3600,
          scope: "user-read-playback-state user-modify-playback-state",
          encryptionKey: ENC_KEY,
        },
        db,
      );
      return res;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/api/token")) {
          return new Response(JSON.stringify({ access_token: "token-A", expires_in: 3600 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        const auth = new Headers(init?.headers).get("Authorization");
        if (auth === "Bearer token-A") {
          return new Response(null, { status: 401 });
        }
        return new Response(null, { status: 204 });
      }),
    );

    await expect(
      executeSpotifyCommand(USER_ID, { action: "next" }, db, TEST_CONFIG),
    ).rejects.toMatchObject({ status: 403, code: "spotify_unauthorized" });

    const afterConn = await readSpotifyConnection(USER_ID, db);
    expect(afterConn?.accessTokenEnc).not.toBeNull();
    expect(decryptToken(afterConn!.accessTokenEnc!, ENC_KEY)).toBe("token-B");
  });

  test("401 na geração atual sem reconexão invalida a geração atual e responde 403 spotify_unauthorized", async () => {
    const db = getDb();
    await seedConnectedUser(3600);
    const beforeConn = await readSpotifyConnection(USER_ID, db);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith("/api/token")) {
          return new Response(JSON.stringify({ access_token: "revoked-token", expires_in: 3600 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(null, { status: 401 });
      }),
    );

    await expect(getSpotifyPlayerState(USER_ID, db, TEST_CONFIG)).rejects.toMatchObject({
      status: 403,
      code: "spotify_unauthorized",
    });

    const afterConn = await readSpotifyConnection(USER_ID, db);
    expect(afterConn?.generation).toBe((beforeConn?.generation ?? 0) + 2);
    expect(afterConn?.accessTokenEnc).toBeNull();
  });

  test("single-flight compartilha par coerente token+geração entre participantes concorrentes", async () => {
    const db = getDb();
    await seedConnectedUser(10);

    let bothRead!: () => void;
    const bothReadPromise = new Promise<void>((resolve) => {
      bothRead = resolve;
    });
    let readCount = 0;
    const origRead = store.readSpotifyConnection;
    vi.spyOn(store, "readSpotifyConnection").mockImplementation(async (uid, targetDb) => {
      const conn = await origRead(uid, targetDb);
      readCount += 1;
      if (readCount >= 2) {
        bothRead();
      }
      return conn;
    });

    const origApply = store.applyRefreshedTokens;
    vi.spyOn(store, "applyRefreshedTokens").mockImplementationOnce(async (params, targetDb) => {
      const res = await origApply(params, targetDb);
      const oauth = await createOAuthState(USER_ID, SESSION_ID, "panel", db);
      await consumeOAuthState(oauth.state, USER_ID, SESSION_ID, db);
      await saveOAuthTokens(
        {
          userId: USER_ID,
          expectedGeneration: oauth.expectedGeneration,
          accessToken: "token-B",
          refreshToken: "refresh-B",
          expiresInSeconds: 3600,
          scope: "user-read-playback-state user-modify-playback-state",
          encryptionKey: ENC_KEY,
        },
        db,
      );
      return res;
    });

    let tokenCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/api/token")) {
          tokenCalls += 1;
          await bothReadPromise;
          return new Response(JSON.stringify({ access_token: "token-A", expires_in: 3600 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        const auth = new Headers(init?.headers).get("Authorization");
        if (auth === "Bearer token-A") {
          return new Response(null, { status: 401 });
        }
        return new Response(null, { status: 204 });
      }),
    );

    const [r1, r2] = await Promise.allSettled([
      executeSpotifyCommand(USER_ID, { action: "next" }, db, TEST_CONFIG),
      executeSpotifyCommand(USER_ID, { action: "previous" }, db, TEST_CONFIG),
    ]);

    expect(tokenCalls).toBe(1);
    expect(r1.status).toBe("rejected");
    expect(r2.status).toBe("rejected");
    const afterConn = await readSpotifyConnection(USER_ID, db);
    expect(afterConn?.accessTokenEnc).not.toBeNull();
    expect(decryptToken(afterConn!.accessTokenEnc!, ENC_KEY)).toBe("token-B");
  });

  test("GET repete no máximo uma vez após 401 e POST não faz retry automático", async () => {
    const db = getDb();
    await seedConnectedUser(3600);

    let playerGetCalls = 0;
    let commandPostCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/api/token")) {
          return new Response(
            JSON.stringify({ access_token: "refreshed-token", expires_in: 3600 }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.endsWith("/v1/me/player") && init?.method === "GET") {
          playerGetCalls += 1;
          return new Response(null, { status: 401 });
        }
        commandPostCalls += 1;
        return new Response(null, { status: 401 });
      }),
    );

    await expect(getSpotifyPlayerState(USER_ID, db, TEST_CONFIG)).rejects.toMatchObject({
      status: 403,
      code: "spotify_unauthorized",
    });
    expect(playerGetCalls).toBe(2);

    await seedConnectedUser(3600);
    await expect(
      executeSpotifyCommand(USER_ID, { action: "next" }, db, TEST_CONFIG),
    ).rejects.toMatchObject({ status: 403, code: "spotify_unauthorized" });
    expect(commandPostCalls).toBe(1);
  });
});

describe("catálogo Spotify (SPEC-40)", () => {
  test("CA8: calcula a próxima página na origem fixa e respeita o limite inclusive", async () => {
    await seedConnectedUser(3600, SPOTIFY_SCOPES);
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({
        items: [{ id: "Playlist1", name: "Privada" }],
        next: "https://example.invalid/",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listSpotifyPlaylists(USER_ID, 99_980, getDb(), TEST_CONFIG)).resolves.toEqual({
      items: [{ id: "Playlist1", name: "Privada" }],
      nextOffset: 100_000,
    });
    await expect(
      listSpotifyPlaylists(USER_ID, 100_000, getDb(), TEST_CONFIG),
    ).resolves.toMatchObject({
      nextOffset: null,
    });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${TEST_CONFIG.apiUrl}/v1/me/playlists?limit=20&offset=99980`,
      `${TEST_CONFIG.apiUrl}/v1/me/playlists?limit=20&offset=100000`,
    ]);
  });

  test.each([
    { granted: undefined, allowed: true },
    { granted: LEGACY_SCOPES, allowed: false },
  ])("CA4: consulta com o escopo da geração renovada ($allowed)", async ({ granted, allowed }) => {
    await seedConnectedUser(15, SPOTIFY_SCOPES);
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith("/api/token")) {
        return Response.json({ access_token: "renewed", expires_in: 3600, scope: granted });
      }
      expect(new Headers(init.headers).get("authorization")).toBe("Bearer renewed");
      return Response.json({ items: [], next: null });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = listSpotifyPlaylists(USER_ID, 0, getDb(), TEST_CONFIG);
    if (allowed) await expect(result).resolves.toEqual({ items: [], nextOffset: null });
    else await expect(result).rejects.toMatchObject({ code: "spotify_playlist_scope_required" });
    expect(await readSpotifyConnection(USER_ID)).toMatchObject({
      scope: granted ?? SPOTIFY_SCOPES,
    });
    expect(fetchMock).toHaveBeenCalledTimes(allowed ? 2 : 1);
  });

  test("CA4: escopo e token vêm da mesma conexão após reconexão concorrente", async () => {
    await seedConnectedUser(15);
    const started = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith("/api/token")) {
        started.resolve();
        await released.promise;
        return Response.json({
          access_token: "superseded",
          expires_in: 3600,
          scope: LEGACY_SCOPES,
        });
      }
      expect(new Headers(init.headers).get("authorization")).toBe("Bearer reconnected");
      return Response.json({ items: [], next: null });
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = listSpotifyPlaylists(USER_ID, 0, getDb(), TEST_CONFIG);
    await started.promise;
    try {
      await seedConnectedUser(3600, SPOTIFY_SCOPES, "reconnected");
    } finally {
      released.resolve();
    }
    await expect(result).resolves.toEqual({ items: [], nextOffset: null });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test.each([200, 429])(
    "CA9: resposta tardia %i preserva o prazo e libera na borda",
    async (status) => {
      await seedConnectedUser(3600, SPOTIFY_SCOPES);
      vi.useFakeTimers({ toFake: ["Date"] });
      const now = Date.now();
      const started = Promise.withResolvers<void>();
      const released = Promise.withResolvers<void>();
      let deviceReads = 0;
      const fetchMock = vi.fn(async (url: string) => {
        if (url.includes("/me/playlists")) {
          started.resolve();
          await released.promise;
          if (status === 429)
            return new Response(null, { status, headers: { "Retry-After": "2" } });
          return Response.json({ items: [], next: null });
        }

        deviceReads += 1;
        if (deviceReads === 1)
          return new Response(null, { status: 429, headers: { "Retry-After": "42" } });
        return Response.json({ devices: [] });
      });
      vi.stubGlobal("fetch", fetchMock);
      const listRead = listSpotifyPlaylists(USER_ID, 0, getDb(), TEST_CONFIG);
      const observed =
        status === 429
          ? expect(listRead).rejects.toMatchObject({ retryAfterSeconds: 41 })
          : expect(listRead).resolves.toEqual({ items: [], nextOffset: null });
      try {
        await started.promise;
        await expect(listSpotifyDevices(USER_ID, getDb(), TEST_CONFIG)).rejects.toMatchObject({
          retryAfterSeconds: 42,
        });
        vi.setSystemTime(now + 1000);
        released.resolve();
        await observed;

        vi.setSystemTime(now + 41_999);
        await expect(listSpotifyDevices(USER_ID, getDb(), TEST_CONFIG)).rejects.toMatchObject({
          retryAfterSeconds: 1,
        });
        expect(deviceReads).toBe(1);
        expect((await readSpotifyConnection(USER_ID))?.rateLimitedUntil?.getTime()).toBe(
          now + 42_000,
        );

        vi.setSystemTime(now + 42_000);
        await expect(listSpotifyDevices(USER_ID, getDb(), TEST_CONFIG)).resolves.toEqual({
          devices: [],
        });
        expect(deviceReads).toBe(2);
      } finally {
        released.resolve();
        vi.useRealTimers();
      }
    },
  );
});
