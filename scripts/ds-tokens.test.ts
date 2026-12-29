import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test } from "vitest";

import {
  buildDesignSystemTokens,
  serializeDesignSystemTokens,
} from "@/lib/cabine-v2/design-system-tokens";
import { NIGHT_TOKENS, PALETTES } from "@/lib/cabine-v2/tokens";

// CA10 da SPEC-93: o arquivo versionado é exatamente o que o `make ds-tokens` gera. Como o
// tokens.ts é testado contra o globals.css, mudar o CSS sem regenerar quebra um dos dois testes.
test("docs/design-system/tokens.json bate com o que o make ds-tokens gera", () => {
  const committed = readFileSync(resolve(process.cwd(), "docs/design-system/tokens.json"), "utf8");
  expect(committed).toBe(serializeDesignSystemTokens());
});

test("tem 15 tokens de cor × 22 temas, com os valores do código", () => {
  const { color, size } = buildDesignSystemTokens();
  expect(color.themes).toHaveLength(22);
  expect(color.tokens).toHaveLength(15);
  for (const token of color.tokens) expect(Object.keys(token.value)).toHaveLength(22);
  const canvas = color.tokens.find((token) => token.name === "canvas")!;
  expect(canvas.value["cockpit-escuro"]).toBe(PALETTES.cockpit.dark.canvas);
  expect(canvas.value["ambient-claro"]).toBe(PALETTES.ambient.light.canvas);
  expect(canvas.value["groove-claro"]).toBe(PALETTES.groove.light.canvas);
  expect(canvas.value["dock-escuro"]).toBe(PALETTES.dock.dark.canvas);
  expect(canvas.value["eva-claro"]).toBe(PALETTES.eva.light.canvas);
  expect(canvas.value["scifi-escuro"]).toBe(PALETTES.scifi.dark.canvas);
  expect(canvas.value["cosmic-claro"]).toBe(PALETTES.cosmic.light.canvas);
  const night = color.tokens.find((token) => token.name === "night-foreground")!;
  expect(night.value["precision-claro"]).toBe(NIGHT_TOKENS.precision["night-foreground"]);
  expect(size.tokens.map((token) => token.name)).toEqual(
    expect.arrayContaining(["target-min", "rail-width", "rail-item", "header-height"]),
  );
});
