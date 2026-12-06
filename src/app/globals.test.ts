import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test } from "vitest";

import { ACCENTS } from "@/lib/preferences/options";

// Pares de cor de ação da SPEC-10 (claro / escuro), com contraste ≥ 4,5:1 nos dois temas.
const EXPECTED = {
  green: { light: "#007a3a", dark: "#00c66d" },
  blue: { light: "#1f5fc4", dark: "#5c9dff" },
  amber: { light: "#8a5300", dark: "#e8a317" },
  violet: { light: "#6b3fc4", dark: "#a98bff" },
  cyan: { light: "#006d80", dark: "#1fbfd6" },
};

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function block(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}(?:,[^{]*)?\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`bloco ${selector} não encontrado`);
  return match[1];
}

function token(body: string, name: string) {
  return body.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
}

test("cada cor de ação aplica --accent e --ring nos dois temas (CA5)", () => {
  expect(ACCENTS.map((accent) => accent.code)).toEqual(Object.keys(EXPECTED));
  for (const [code, { light, dark }] of Object.entries(EXPECTED)) {
    const lightBody = block(`[data-accent="${code}"]`);
    const darkBody = block(`.dark[data-accent="${code}"]`);
    expect([token(lightBody, "accent"), token(lightBody, "ring")]).toEqual([light, light]);
    expect([token(darkBody, "accent"), token(darkBody, "ring")]).toEqual([dark, dark]);
    expect(block(`.dark [data-accent="${code}"]`)).toBe(darkBody);
  }
});

test("o verde também é o --accent dos tokens base dos dois temas", () => {
  expect(token(block(":root"), "accent")).toBe(EXPECTED.green.light);
  expect(token(block(".dark"), "accent")).toBe(EXPECTED.green.dark);
});

test("html e body recebem background-color: var(--background) (CA6)", () => {
  const htmlBody = block("html");
  expect(htmlBody).toMatch(/background-color:\s*var\(--background\);/);
  expect(css).toMatch(/html,\s*\nbody\s*\{[^}]*background-color:\s*var\(--background\);/);
});
