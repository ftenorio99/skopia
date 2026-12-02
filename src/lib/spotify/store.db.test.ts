import { randomBytes } from "node:crypto";

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { spotifyConnections, spotifyOauthStates, user } from "@/db/schema";
import { resetAuthTables } from "@/test/db";

import { decryptToken } from "./crypto";
import {
  applyRefreshedTokens,
  consumeOAuthState,
  createOAuthState,
  disconnectSpotify,
  invalidateSpotifyGeneration,
  readSpotifyConnection,
  recordRateLimit,
  saveOAuthTokens,
} from "./store";

const USER_1 = "user-spotify-1";
const USER_2 = "user-spotify-2";
const SESSION_1 = "session-1";
const SESSION_2 = "session-2";
const ENC_KEY = randomBytes(32);

async function createUser(id: string) {
  await getDb()
    .insert(user)
    .values({ id, name: id, email: `${id}@exemplo.com` });
}

beforeEach(async () => {
  await resetAuthTables();
  await createUser(USER_1);
  await createUser(USER_2);
});

describe("spotify_oauth_states e geração persistente (CA1, CA2, B1)", () => {
  it("consumo atômico de state: uso único e sessão alheia não consome o state legítimo", async () => {
    const db = getDb();
    const { state } = await createOAuthState(USER_1, SESSION_1, "panel", db);

    // Outra sessão ou outro usuário não consegue consumir o state legítimo.
    expect(await consumeOAuthState(state, USER_1, SESSION_2, db)).toBeNull();
    expect(await consumeOAuthState(state, USER_2, SESSION_1, db)).toBeNull();

    // O state legítimo continua intacto para a sessão original e só pode ser usado uma vez.
    const [first, second] = await Promise.all([
      consumeOAuthState(state, USER_1, SESSION_1, db),
      consumeOAuthState(state, USER_1, SESSION_1, db),
    ]);
    expect([first, second].filter(Boolean)).toHaveLength(1);
  });

  it("desconexão durante callback em voo impede restauração da conexão e invalida pendentes", async () => {
    const db = getDb();
    const { state, expectedGeneration } = await createOAuthState(USER_1, SESSION_1, "panel", db);
    const consumed = await consumeOAuthState(state, USER_1, SESSION_1, db);
    expect(consumed?.expectedGeneration).toBe(expectedGeneration);

    // Barreira: enquanto o callback aguarda o /api/token externo, o usuário desconecta.
    await disconnectSpotify(USER_1, db);

    const connAfterDisconnect = await readSpotifyConnection(USER_1, db);
    expect(connAfterDisconnect?.generation).toBe(expectedGeneration + 1);
    expect(connAfterDisconnect?.accessTokenEnc).toBeNull();

    // O callback atrasado tenta gravar com expectedGeneration antiga: deve falhar sem restaurar!
    const saved = await saveOAuthTokens(
      {
        userId: USER_1,
        expectedGeneration,
        accessToken: "late-access",
        refreshToken: "late-refresh",
        expiresInSeconds: 3600,
        scope: "user-read-playback-state",
        encryptionKey: ENC_KEY,
      },
      db,
    );
    expect(saved).toBe(false);

    const finalConn = await readSpotifyConnection(USER_1, db);
    expect(finalConn?.accessTokenEnc).toBeNull();
    expect(finalConn?.refreshTokenEnc).toBeNull();
  });

  it("duas tentativas simultâneas de conexão: primeira a concluir vence e segunda é descartada", async () => {
    const db = getDb();
    const attemptA = await createOAuthState(USER_1, SESSION_1, "panel", db);
    const attemptB = await createOAuthState(USER_1, SESSION_1, "settings", db);
    expect(attemptA.expectedGeneration).toBe(attemptB.expectedGeneration);

    const rowA = await consumeOAuthState(attemptA.state, USER_1, SESSION_1, db);
    const rowB = await consumeOAuthState(attemptB.state, USER_1, SESSION_1, db);
    expect(rowA).not.toBeNull();
    expect(rowB).not.toBeNull();

    const savedA = await saveOAuthTokens(
      {
        userId: USER_1,
        expectedGeneration: rowA!.expectedGeneration,
        accessToken: "access-A",
        refreshToken: "refresh-A",
        expiresInSeconds: 3600,
        scope: "user-read-playback-state",
        encryptionKey: ENC_KEY,
      },
      db,
    );
    const savedB = await saveOAuthTokens(
      {
        userId: USER_1,
        expectedGeneration: rowB!.expectedGeneration,
        accessToken: "access-B",
        refreshToken: "refresh-B",
        expiresInSeconds: 3600,
        scope: "user-read-playback-state",
        encryptionKey: ENC_KEY,
      },
      db,
    );

    expect(savedA).toBe(true);
    expect(savedB).toBe(false);

    const conn = await readSpotifyConnection(USER_1, db);
    expect(decryptToken(conn!.accessTokenEnc!, ENC_KEY)).toBe("access-A");
  });

  it("desconexão remove estados OAuth pendentes do usuário", async () => {
    const db = getDb();
    await createOAuthState(USER_1, SESSION_1, "panel", db);
    await createOAuthState(USER_2, SESSION_2, "panel", db);

    await disconnectSpotify(USER_1, db);

    const remaining1 = await db
      .select()
      .from(spotifyOauthStates)
      .where(eq(spotifyOauthStates.userId, USER_1));
    const remaining2 = await db
      .select()
      .from(spotifyOauthStates)
      .where(eq(spotifyOauthStates.userId, USER_2));
    expect(remaining1).toHaveLength(0);
    expect(remaining2).toHaveLength(1);
  });
});

describe("refresh atrasado, geração e rate_limited_until (CA4, B2, B3)", () => {
  it("refresh atrasado ou invalid_grant antigo não modifica nem apaga conexão mais recente", async () => {
    const db = getDb();
    const s1 = await createOAuthState(USER_1, SESSION_1, "panel", db);
    await consumeOAuthState(s1.state, USER_1, SESSION_1, db);
    await saveOAuthTokens(
      {
        userId: USER_1,
        expectedGeneration: s1.expectedGeneration,
        accessToken: "access-1",
        refreshToken: "refresh-1",
        expiresInSeconds: 3600,
        scope: "user-read-playback-state",
        encryptionKey: ENC_KEY,
      },
      db,
    );

    const connGen1 = await readSpotifyConnection(USER_1, db);
    const oldGeneration = connGen1!.generation;

    // Usuário desconecta e reconecta (avança para geração mais recente).
    await disconnectSpotify(USER_1, db);
    const s2 = await createOAuthState(USER_1, SESSION_1, "panel", db);
    await consumeOAuthState(s2.state, USER_1, SESSION_1, db);
    await saveOAuthTokens(
      {
        userId: USER_1,
        expectedGeneration: s2.expectedGeneration,
        accessToken: "access-2",
        refreshToken: "refresh-2",
        expiresInSeconds: 3600,
        scope: "user-read-playback-state",
        encryptionKey: ENC_KEY,
      },
      db,
    );

    // Refresh atrasado da geração antiga tenta gravar -> descartado.
    const lateRefresh = await applyRefreshedTokens(
      {
        userId: USER_1,
        expectedGeneration: oldGeneration,
        accessToken: "stale-access",
        refreshToken: "stale-refresh",
        expiresInSeconds: 3600,
        encryptionKey: ENC_KEY,
      },
      db,
    );
    expect(lateRefresh.updated).toBe(false);

    // invalid_grant da geração antiga tenta limpar -> não apaga conexão atual.
    const invalidated = await invalidateSpotifyGeneration(USER_1, oldGeneration, db);
    expect(invalidated).toBe(false);

    const current = await readSpotifyConnection(USER_1, db);
    expect(decryptToken(current!.accessTokenEnc!, ENC_KEY)).toBe("access-2");
  });

  it("rate_limited_until usa GREATEST (nunca reduz prazo maior) e sobrevive a desconexão/reconexão", async () => {
    const db = getDb();
    const t0 = new Date("2026-12-02T12:00:00Z");

    const longUntil = await recordRateLimit(USER_1, 120, db, t0);
    // Resposta posterior com intervalo menor (10 s) não reduz o prazo vigente (120 s).
    const afterShort = await recordRateLimit(USER_1, 10, db, t0);
    expect(afterShort.getTime()).toBe(longUntil.getTime());

    // Desconexão preserva rate_limited_until.
    await disconnectSpotify(USER_1, db);
    const [row] = await db
      .select()
      .from(spotifyConnections)
      .where(eq(spotifyConnections.userId, USER_1));
    expect(row.rateLimitedUntil?.getTime()).toBe(longUntil.getTime());
  });
});
