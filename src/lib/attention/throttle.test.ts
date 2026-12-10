// @vitest-environment node
import { describe, expect, it } from "vitest";

import { attentionReposKey, createAttentionThrottle } from "./throttle";
import type { AttentionSnapshot } from "./types";

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);

function snapshot(remaining: number, resetInMs: number): AttentionSnapshot {
  return {
    fetchedAt: new Date(T0).toISOString(),
    viewer: "eu",
    repos: [],
    items: [],
    rateLimit: { remaining, resetAt: new Date(T0 + resetInMs).toISOString() },
  };
}

describe("createAttentionThrottle", () => {
  it("depois de um 429, bloqueia até a espera passar (CA6)", () => {
    let now = T0;
    const throttle = createAttentionThrottle(() => now);
    expect(throttle.check("k")).toEqual({ kind: "go" });
    expect(throttle.recordRateLimited(60)).toBe(60);
    now += 59_000;
    expect(throttle.check("k")).toEqual({ kind: "blocked", retryAfterSeconds: 1 });
    now += 1_000;
    expect(throttle.check("k")).toEqual({ kind: "go" });
  });

  it("sem espera informada, aguarda 60 s", () => {
    let now = T0;
    const throttle = createAttentionThrottle(() => now);
    expect(throttle.recordRateLimited(null)).toBe(60);
    now += 30_000;
    expect(throttle.check("k")).toEqual({ kind: "blocked", retryAfterSeconds: 30 });
  });

  it("com menos de 100 de limite, devolve o último retrato da mesma lista até o reset (CA7)", () => {
    let now = T0;
    const throttle = createAttentionThrottle(() => now);
    const low = snapshot(99, 600_000);
    throttle.recordSuccess("k", low);
    expect(throttle.check("k")).toEqual({ kind: "cached", snapshot: low });
    expect(throttle.check("outra")).toEqual({ kind: "go" });
    now += 600_000;
    expect(throttle.check("k")).toEqual({ kind: "go" });

    throttle.recordSuccess("k", snapshot(100, 600_000));
    expect(throttle.check("k")).toEqual({ kind: "go" });
  });

  it("chave igual para a mesma lista em outra ordem ou caixa", () => {
    expect(attentionReposKey(["b/c", "A/B"])).toBe(attentionReposKey(["a/b", "B/C"]));
  });
});
