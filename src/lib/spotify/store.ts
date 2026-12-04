import "server-only";

import { and, eq, lte, sql } from "drizzle-orm";

import { getDb, type Database } from "@/db";
import { spotifyConnections, spotifyOauthStates } from "@/db/schema";

import { encryptToken, generateOAuthState, hashOAuthState } from "./crypto";
import type { SpotifyOAuthOrigin } from "./types";

export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const LOCK_TIMEOUT_SQL = sql`SET LOCAL lock_timeout = '3000ms'`;

export type SpotifyConnectionRow = typeof spotifyConnections.$inferSelect;
export type SpotifyOAuthStateRow = typeof spotifyOauthStates.$inferSelect;

export async function createOAuthState(
  userId: string,
  sessionId: string,
  origin: SpotifyOAuthOrigin,
  db: Database = getDb(),
  now: Date = new Date(),
): Promise<{ state: string; expectedGeneration: number }> {
  const state = generateOAuthState();
  const stateHash = hashOAuthState(state);
  const expiresAt = new Date(now.getTime() + OAUTH_STATE_TTL_MS);

  const expectedGeneration = await db.transaction(async (tx) => {
    await tx.execute(LOCK_TIMEOUT_SQL);
    await tx
      .insert(spotifyConnections)
      .values({ userId })
      .onConflictDoNothing({ target: spotifyConnections.userId });

    const [conn] = await tx
      .select({ generation: spotifyConnections.generation })
      .from(spotifyConnections)
      .where(eq(spotifyConnections.userId, userId))
      .for("update");

    await tx.delete(spotifyOauthStates).where(lte(spotifyOauthStates.expiresAt, now));

    await tx.insert(spotifyOauthStates).values({
      stateHash,
      userId,
      sessionId,
      origin,
      expectedGeneration: conn.generation,
      expiresAt,
      createdAt: now,
    });

    return conn.generation;
  });

  return { state, expectedGeneration };
}

// Consome o state atomicamente vinculado ao usuário e à sessão atual (uso único).
// Outra sessão ou usuário não casa no WHERE e não consome o state legítimo.
export async function consumeOAuthState(
  state: string,
  userId: string,
  sessionId: string,
  db: Database = getDb(),
): Promise<SpotifyOAuthStateRow | null> {
  if (!state) return null;
  const stateHash = hashOAuthState(state);
  const [deleted] = await db
    .delete(spotifyOauthStates)
    .where(
      and(
        eq(spotifyOauthStates.stateHash, stateHash),
        eq(spotifyOauthStates.userId, userId),
        eq(spotifyOauthStates.sessionId, sessionId),
      ),
    )
    .returning();
  return deleted ?? null;
}

export async function saveOAuthTokens(
  params: {
    userId: string;
    expectedGeneration: number;
    accessToken: string;
    refreshToken: string;
    expiresInSeconds: number;
    scope: string;
    encryptionKey: Buffer;
    now?: Date;
  },
  db: Database = getDb(),
): Promise<boolean> {
  const now = params.now ?? new Date();
  const expiresAt = new Date(now.getTime() + params.expiresInSeconds * 1000);
  const accessTokenEnc = encryptToken(params.accessToken, params.encryptionKey);
  const refreshTokenEnc = encryptToken(params.refreshToken, params.encryptionKey);

  return db.transaction(async (tx) => {
    await tx.execute(LOCK_TIMEOUT_SQL);
    const updated = await tx
      .update(spotifyConnections)
      .set({
        generation: sql`${spotifyConnections.generation} + 1`,
        accessTokenEnc,
        refreshTokenEnc,
        expiresAt,
        scope: params.scope,
        connectedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(spotifyConnections.userId, params.userId),
          eq(spotifyConnections.generation, params.expectedGeneration),
        ),
      )
      .returning({ generation: spotifyConnections.generation });

    return updated.length === 1;
  });
}

export async function disconnectSpotify(
  userId: string,
  db: Database = getDb(),
  now: Date = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(LOCK_TIMEOUT_SQL);
    await tx
      .insert(spotifyConnections)
      .values({ userId })
      .onConflictDoNothing({ target: spotifyConnections.userId });

    await tx
      .update(spotifyConnections)
      .set({
        generation: sql`${spotifyConnections.generation} + 1`,
        accessTokenEnc: null,
        refreshTokenEnc: null,
        expiresAt: null,
        scope: null,
        connectedAt: null,
        updatedAt: now,
      })
      .where(eq(spotifyConnections.userId, userId));

    await tx.delete(spotifyOauthStates).where(eq(spotifyOauthStates.userId, userId));
  });
}

export async function readSpotifyConnection(
  userId: string,
  db: Database = getDb(),
): Promise<SpotifyConnectionRow | null> {
  const [row] = await db
    .select()
    .from(spotifyConnections)
    .where(eq(spotifyConnections.userId, userId));
  return row ?? null;
}

export async function applyRefreshedTokens(
  params: {
    userId: string;
    expectedGeneration: number;
    accessToken: string;
    refreshToken: string;
    expiresInSeconds: number;
    scope?: string;
    encryptionKey: Buffer;
    now?: Date;
  },
  db: Database = getDb(),
): Promise<{ updated: false } | { updated: true; generation: number; scope: string | null }> {
  const now = params.now ?? new Date();
  const expiresAt = new Date(now.getTime() + params.expiresInSeconds * 1000);
  const accessTokenEnc = encryptToken(params.accessToken, params.encryptionKey);
  const refreshTokenEnc = encryptToken(params.refreshToken, params.encryptionKey);

  return db.transaction(async (tx) => {
    await tx.execute(LOCK_TIMEOUT_SQL);
    const updated = await tx
      .update(spotifyConnections)
      .set({
        generation: sql`${spotifyConnections.generation} + 1`,
        accessTokenEnc,
        refreshTokenEnc,
        expiresAt,
        scope: params.scope ?? sql`${spotifyConnections.scope}`,
        updatedAt: now,
      })
      .where(
        and(
          eq(spotifyConnections.userId, params.userId),
          eq(spotifyConnections.generation, params.expectedGeneration),
        ),
      )
      .returning({ generation: spotifyConnections.generation, scope: spotifyConnections.scope });

    if (updated.length !== 1) return { updated: false };
    return { updated: true, ...updated[0] };
  });
}

// Invalida tokens apenas da geração informada: nunca apaga uma conexão mais recente.
export async function invalidateSpotifyGeneration(
  userId: string,
  expectedGeneration: number,
  db: Database = getDb(),
  now: Date = new Date(),
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(LOCK_TIMEOUT_SQL);
    const updated = await tx
      .update(spotifyConnections)
      .set({
        generation: sql`${spotifyConnections.generation} + 1`,
        accessTokenEnc: null,
        refreshTokenEnc: null,
        expiresAt: null,
        scope: null,
        connectedAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(spotifyConnections.userId, userId),
          eq(spotifyConnections.generation, expectedGeneration),
        ),
      )
      .returning({ generation: spotifyConnections.generation });
    return updated.length === 1;
  });
}

// Atualiza `rate_limited_until` de forma atômica e monotônica (nunca reduz prazo maior vigente).
export async function recordRateLimit(
  userId: string,
  retryAfterSeconds: number,
  db: Database = getDb(),
  now: Date = new Date(),
): Promise<Date> {
  const until = new Date(now.getTime() + retryAfterSeconds * 1000);
  const [row] = await db
    .insert(spotifyConnections)
    .values({
      userId,
      rateLimitedUntil: until,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: spotifyConnections.userId,
      set: {
        rateLimitedUntil: sql`GREATEST(COALESCE(${spotifyConnections.rateLimitedUntil}, to_timestamp(0)), excluded.rate_limited_until)`,
        updatedAt: now,
      },
    })
    .returning({ rateLimitedUntil: spotifyConnections.rateLimitedUntil });

  return row?.rateLimitedUntil ?? until;
}
