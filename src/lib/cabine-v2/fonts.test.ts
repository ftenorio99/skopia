import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test } from "vitest";

const FONTS_DIR = resolve(process.cwd(), "src/lib/cabine-v2/fonts");
const NEWSREADER = resolve(FONTS_DIR, "newsreader-opsz60-wght300-latin.woff2");

test("a Newsreader estática tem no máximo 30 KB e é um woff2 (CA17 da SPEC-65)", () => {
  expect(existsSync(NEWSREADER)).toBe(true);
  expect(statSync(NEWSREADER).size).toBeLessThanOrEqual(30_720);
  expect(readFileSync(NEWSREADER).subarray(0, 4).toString("latin1")).toBe("wOF2");
});

test("a licença OFL da Newsreader fica ao lado da fonte (CA17 da SPEC-65)", () => {
  const license = readFileSync(resolve(FONTS_DIR, "OFL.txt"), "utf8");
  expect(license).toContain("Newsreader");
  expect(license).toContain("SIL Open Font License, Version 1.1");
});

test("as fontes de identidade ficam sem preload, e a Newsreader vem do next/font/local (CA15 e CA17 da SPEC-65, CA4 da SPEC-101 e da SPEC-103)", () => {
  const source = readFileSync(resolve(process.cwd(), "src/lib/cabine-v2/fonts.ts"), "utf8");
  expect(source.match(/^\s+preload: false,$/gm)).toHaveLength(13);
  expect(source).toContain('from "next/font/local"');
  expect(source).toContain("./fonts/newsreader-opsz60-wght300-latin.woff2");
});
