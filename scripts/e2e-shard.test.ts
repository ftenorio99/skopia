import { describe, expect, it } from "vitest";

import { isInShard } from "./e2e-shard";

describe("isInShard", () => {
  it("põe cada teste em exatamente uma parte, cobrindo a suíte inteira (#106 CA2)", () => {
    const total = 4;
    const count = 702;
    const seen = new Map<number, number>();
    for (let current = 1; current <= total; current++) {
      for (let index = 0; index < count; index++) {
        if (isInShard(index, { current, total })) seen.set(index, (seen.get(index) ?? 0) + 1);
      }
    }
    expect(seen.size).toBe(count);
    expect([...seen.values()].every((times) => times === 1)).toBe(true);
  });

  it("espalha testes vizinhos (do mesmo arquivo) por todas as partes, em rodízio", () => {
    const shards = [0, 1, 2, 3, 4].map((index) =>
      [1, 2, 3, 4].find((current) => isInShard(index, { current, total: 4 }))!,
    );
    expect(shards).toEqual([1, 2, 3, 4, 1]);
  });

  it("divide em partes de tamanho quase igual", () => {
    const sizes = [1, 2, 3, 4].map(
      (current) =>
        Array.from({ length: 702 }, (_, index) => index).filter((index) =>
          isInShard(index, { current, total: 4 }),
        ).length,
    );
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });
});
