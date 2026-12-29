import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  composite,
  contrastRatio,
  hexToRgb,
  oklchToRgb,
  parseOklch,
} from "@/lib/cabine-v2/contrast";
import { PALETTES } from "@/lib/cabine-v2/tokens";

import { FIELD_SKINS } from "./field-skin";

// CA16 da SPEC-122: o relógio passa 4,5:1 sobre qualquer cor que o Hex Field desenhe,
// inclusive o fio da malha composto sobre cada preenchimento. A grade do CRT só escurece, então o
// pior caso é sem ela. A data fica
// sobre uma tarja com o fundo da tela (eva.css), e os dígitos não seguem a cor de ação.
describe.each(["dark", "light"] as const)("Hex Field no tema %s", (theme) => {
  const skin = FIELD_SKINS[theme];
  const fills = [...skin.bg, ...skin.operation, ...skin.breach].map(hexToRgb);
  const wires = skin.wire.flatMap((wire) =>
    fills.map((fill) => composite({ ...hexToRgb(wire), alpha: skin.wireAlpha }, fill)),
  );
  it("o relógio passa 4,5:1 sobre o campo", () => {
    const ink = oklchToRgb(parseOklch(PALETTES.eva[theme].accent));
    const worst = Math.min(...[...fills, ...wires].map((color) => contrastRatio(ink, color)));
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });

  it("os dígitos usam o acento da identidade em qualquer cor de ação", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const block = css.slice(css.indexOf(`[data-identity="eva"].${theme} {`)).split("}")[0];
    expect(block).toContain(`--eva-digit: ${PALETTES.eva[theme].accent};`);
  });

  it("não acende por cima das cores conferidas", () => {
    expect(skin.bloomOperation[1]).toBe(0);
    expect(skin.bloomBreach[1]).toBe(0);
  });
});
