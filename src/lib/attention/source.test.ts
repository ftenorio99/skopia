import { describe, expect, it } from "vitest";

import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { attentionSourceKey, getAttentionSource } from "./source";

describe("getAttentionSource (CA8)", () => {
  it("usa 2 min / 10 min, cache e uma chave por lista", () => {
    const a = getAttentionSource(["ftenorio99/skopia", "dono/app"]);
    const sameReordered = getAttentionSource(["Dono/App", "ftenorio99/skopia"]);
    const other = getAttentionSource(["ftenorio99/skopia"]);

    expect(sameReordered).toBe(a);
    expect(other).not.toBe(a);
    expect(a.key).toMatch(/^attention-[0-9a-f]{8}$/);
    expect(a.key).toBe(attentionSourceKey(["dono/app", "ftenorio99/skopia"]));
    expect(a.intervalMs).toBe(2 * 60 * 1000);
    expect(a.staleAfterMs).toBe(10 * 60 * 1000);
    expect(refreshPolicies.attention).toEqual({ intervalMs: 120_000, staleAfterMs: 600_000 });
    expect(a.cache).toBe(true);
  });
});
