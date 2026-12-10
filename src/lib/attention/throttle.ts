import "server-only";

import type { AttentionSnapshot } from "./types";

// Guardas do limite do GitHub no servidor (SPEC-85). O runtime repetiria a busca no intervalo
// da fonte; aqui o processo lembra até quando o GitHub pediu para esperar e, com pouco limite
// sobrando, devolve o último retrato em vez de gastar o resto. Estado em memória: some num
// reinício, com o custo de no máximo uma chamada a mais.

export const LOW_REMAINING = 100;
const DEFAULT_WAIT_SECONDS = 60;

export type ThrottleDecision =
  | { kind: "go" }
  | { kind: "blocked"; retryAfterSeconds: number }
  | { kind: "cached"; snapshot: AttentionSnapshot };

export type AttentionThrottle = {
  check(key: string): ThrottleDecision;
  recordSuccess(key: string, snapshot: AttentionSnapshot): void;
  recordRateLimited(retryAfterSeconds: number | null): number;
  reset(): void;
};

export function createAttentionThrottle(now: () => number = Date.now): AttentionThrottle {
  let blockedUntil = 0;
  let last: { key: string; snapshot: AttentionSnapshot } | null = null;

  return {
    check(key) {
      const current = now();
      if (blockedUntil > current) {
        return { kind: "blocked", retryAfterSeconds: Math.ceil((blockedUntil - current) / 1000) };
      }
      const rate = last?.snapshot.rateLimit;
      if (last && last.key === key && rate && rate.remaining < LOW_REMAINING) {
        const resetAt = Date.parse(rate.resetAt);
        if (Number.isFinite(resetAt) && resetAt > current) {
          return { kind: "cached", snapshot: last.snapshot };
        }
      }
      return { kind: "go" };
    },
    recordSuccess(key, snapshot) {
      last = { key, snapshot };
    },
    recordRateLimited(retryAfterSeconds) {
      const seconds = retryAfterSeconds ?? DEFAULT_WAIT_SECONDS;
      blockedUntil = Math.max(blockedUntil, now() + seconds * 1000);
      return seconds;
    },
    reset() {
      blockedUntil = 0;
      last = null;
    },
  };
}

/** A guarda do processo, usada pela rota `GET /api/attention`. */
export const attentionThrottle = createAttentionThrottle(() => Date.now());

/** Chave da lista: a mesma lista em outra ordem ou caixa dá a mesma chave. */
export function attentionReposKey(repos: readonly string[]): string {
  return [...repos]
    .map((repo) => repo.toLowerCase())
    .sort()
    .join(",");
}
