import { describe, expect, it } from "vitest";

import { defineSource, type SourceConfig } from "./define-source";

const valid: SourceConfig<number> = {
  key: "tasks",
  fetcher: async () => 1,
  intervalMs: 1000,
  staleAfterMs: 3000,
  cache: true,
};

describe("defineSource", () => {
  it("aceita uma configuração válida, com timeoutMs padrão de 15 s", () => {
    expect(defineSource(valid)).toEqual({ ...valid, timeoutMs: 15_000 });
  });

  it.each([{ key: "a" }, { key: "a-1".padEnd(64, "x") }, { staleAfterMs: 1000 }, { timeoutMs: 1 }])(
    "aceita %o",
    (override) => {
      expect(defineSource({ ...valid, ...override })).toMatchObject(override);
    },
  );

  it.each([
    ["key", ""],
    ["key", "x".repeat(65)],
    ["key", "Tasks"],
    ["key", "a:b"],
    ["key", "a_b"],
    ["intervalMs", 0],
    ["intervalMs", -1],
    ["intervalMs", 1.5],
    ["intervalMs", Number.NaN],
    ["intervalMs", Number.POSITIVE_INFINITY],
    ["staleAfterMs", 999],
    ["staleAfterMs", 1000.5],
    ["staleAfterMs", Number.POSITIVE_INFINITY],
    ["timeoutMs", 0],
    ["timeoutMs", -5],
    ["timeoutMs", 2.5],
  ])("recusa %s = %o citando o campo", (field, value) => {
    expect(() => defineSource({ ...valid, [field]: value })).toThrowError(new RegExp(field));
  });
});
