import { describe, expect, it } from "vitest";

import {
  composite,
  contrastRatio,
  hexToRgb,
  isInSrgbGamut,
  oklchToRgb,
  parseOklch,
  resolveColor,
} from "./contrast";

describe("contraste da WCAG 2.x (SPEC-63, CA11)", () => {
  it("preto e branco dão 21:1", () => {
    expect(contrastRatio(hexToRgb("#000000"), hexToRgb("#ffffff"))).toBeCloseTo(21, 5);
  });

  it("#767676 sobre branco dá cerca de 4,54:1", () => {
    expect(contrastRatio(hexToRgb("#767676"), hexToRgb("#ffffff"))).toBeCloseTo(4.54, 2);
  });

  it("a ordem das cores não muda a razão", () => {
    const a = hexToRgb("#1f5fc4");
    const b = hexToRgb("#f6f3ee");
    expect(contrastRatio(a, b)).toBe(contrastRatio(b, a));
  });
});

describe("conversão de oklch()", () => {
  it("lê L, C, H e alfa, em número ou porcentagem", () => {
    expect(parseOklch("oklch(0.5 0.1 200)")).toEqual({ l: 0.5, c: 0.1, h: 200, alpha: 1 });
    expect(parseOklch("oklch(50% 0.1 200 / 80%)")).toEqual({ l: 0.5, c: 0.1, h: 200, alpha: 0.8 });
    expect(parseOklch("oklch(0.28 0.04 294 / 0.8)").alpha).toBe(0.8);
  });

  it("recusa valor malformado", () => {
    expect(() => parseOklch("oklch(0.5 0.1)")).toThrow();
    expect(() => parseOklch("#ffffff")).toThrow();
  });

  it("converte branco, preto e um laranja conhecido para sRGB", () => {
    const white = oklchToRgb(parseOklch("oklch(1 0 0)"));
    const black = oklchToRgb(parseOklch("oklch(0 0 0)"));
    expect([white.r, white.g, white.b].map((c) => Math.round(c * 255))).toEqual([255, 255, 255]);
    expect([black.r, black.g, black.b].map((c) => Math.round(c * 255))).toEqual([0, 0, 0]);
    // #ff9228 do Lab v0.3 é cerca de oklch(0.761 0.169 58.2): cada canal a até 1/255.
    const orange = oklchToRgb(parseOklch("oklch(0.761 0.169 58.2)"));
    [255, 146, 40].forEach((expected, i) => {
      const channel = [orange.r, orange.g, orange.b][i] * 255;
      expect(Math.abs(channel - expected)).toBeLessThanOrEqual(1);
    });
  });

  it("aponta cor fora da gama sRGB", () => {
    // O ciano claro da SPEC-10 (#006d80) cabe; croma 0,2 em L 0,99 não.
    expect(isInSrgbGamut(parseOklch("oklch(0.492 0.087 215.3)"))).toBe(true);
    expect(isInSrgbGamut(parseOklch("oklch(0.99 0.2 300)"))).toBe(false);
  });
});

describe("composição de alfa", () => {
  it("compõe metade de branco sobre preto no espaço codificado", () => {
    const result = composite({ r: 1, g: 1, b: 1, alpha: 0.5 }, hexToRgb("#000000"));
    expect(result).toEqual({ r: 0.5, g: 0.5, b: 0.5, alpha: 1 });
  });

  it("resolveColor compõe a cor translúcida sobre o fundo e exige fundo", () => {
    expect(resolveColor("oklch(1 0 0 / 0)", hexToRgb("#000000")).r).toBeCloseTo(0, 5);
    expect(() => resolveColor("oklch(1 0 0 / 0.5)")).toThrow();
  });
});
