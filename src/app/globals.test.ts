import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

import { expect, test } from "vitest";

import {
  contrastRatio,
  isInSrgbGamut,
  parseOklch,
  resolveColor,
  type Rgb,
} from "@/lib/cabine-v2/contrast";
import { COLOR_TOKENS, EXPLICIT_ACCENTS, PALETTES } from "@/lib/cabine-v2/tokens";
import { ACCENTS, IDENTITIES, THEMES } from "@/lib/preferences/options";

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

// Cabine v2 (SPEC-63, ADR 0008)

const V2_PALETTE_TOKENS = [
  ...COLOR_TOKENS,
  "radius-card",
  "radius-control",
  "display-weight",
  "display-tracking",
  "focus",
  "font-display",
] as const;

function v2Palette(identity: string, theme: string) {
  const body = block(`[data-identity="${identity}"].${theme}`);
  return (name: string) => token(body, `v2-${name}`);
}

function v2Explicit(theme: string, color: string) {
  const body = block(`[data-identity].${theme}[data-accent-choice="${color}"]`);
  return (name: string) => token(body, `v2-${name}`);
}

const PALETTE_CASES = IDENTITIES.flatMap(({ code: identity }) =>
  THEMES.map(({ code: theme }) => [identity, theme] as const),
);

test("os seis blocos de paleta definem todos os tokens do contrato, com as cores em oklch() (CA10)", () => {
  for (const [identity, theme] of PALETTE_CASES) {
    const get = v2Palette(identity, theme);
    for (const name of V2_PALETTE_TOKENS) {
      expect(get(name), `${identity}/${theme} --v2-${name}`).toBeDefined();
    }
    for (const name of COLOR_TOKENS) {
      const value = get(name) ?? "";
      expect(value, `${identity}/${theme} --v2-${name}`).toMatch(/^oklch\(/);
      expect(isInSrgbGamut(parseOklch(value)), `${identity}/${theme} --v2-${name}`).toBe(true);
    }
    expect(get("focus")).toBe("var(--v2-accent)");
    expect(get("font-display")).toContain(`var(--font-v2-${identity}`);
  }
});

test("a lista de src/lib/cabine-v2/tokens.ts é a mesma do CSS (CA10)", () => {
  for (const [identity, theme] of PALETTE_CASES) {
    const get = v2Palette(identity, theme);
    for (const [name, value] of Object.entries(PALETTES[identity][theme])) {
      expect(get(name), `${identity}/${theme} --v2-${name}`).toBe(value);
    }
  }
  for (const { code: theme } of THEMES) {
    for (const { code: color } of ACCENTS) {
      const get = v2Explicit(theme, color);
      expect(get("accent")).toBe(EXPLICIT_ACCENTS[theme][color].accent);
      expect(get("on-accent")).toBe(EXPLICIT_ACCENTS[theme][color]["on-accent"]);
    }
  }
});

test("cada cor de ação tem bloco do v2 por tema, válido nas três identidades, em oklch() (CA10)", () => {
  for (const { code: theme } of THEMES) {
    for (const { code: color } of ACCENTS) {
      const get = v2Explicit(theme, color);
      const accent = get("accent") ?? "";
      expect(accent).toMatch(/^oklch\(/);
      expect(get("on-accent")).toMatch(/^oklch\(/);
      expect(isInSrgbGamut(parseOklch(accent))).toBe(true);
    }
  }
});

// Contraste no limite inclusivo: 4,5:1 passa.
function expectContrast(label: string, fg: string, bg: Rgb, min: number, canvas: Rgb) {
  const ratio = contrastRatio(resolveColor(fg, canvas), bg);
  expect(ratio, `${label}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(min);
}

test("contraste das seis paletas, com superfície translúcida composta sobre o canvas (CA11)", () => {
  for (const [identity, theme] of PALETTE_CASES) {
    const get = (name: string) => v2Palette(identity, theme)(name) ?? "";
    const canvas = resolveColor(get("canvas"));
    const background = (name: string) => resolveColor(get(name), canvas);
    const label = (fg: string, bg: string) => `${identity}/${theme} ${fg} sobre ${bg}`;
    for (const bg of ["canvas", "surface", "surface-raised", "control"]) {
      for (const fg of ["foreground", "muted"]) {
        expectContrast(label(fg, bg), get(fg), background(bg), 4.5, canvas);
      }
    }
    for (const bg of ["canvas", "surface"]) {
      expectContrast(label("accent", bg), get("accent"), background(bg), 4.5, canvas);
      expectContrast(label("danger", bg), get("danger"), background(bg), 4.5, canvas);
      // --v2-focus é var(--v2-accent): o anel segue o acento resolvido.
      expectContrast(label("focus", bg), get("accent"), background(bg), 3, canvas);
    }
    expectContrast(
      label("on-accent", "accent"),
      get("on-accent"),
      background("accent"),
      4.5,
      canvas,
    );
    expectContrast(
      label("on-danger", "danger"),
      get("on-danger"),
      background("danger"),
      4.5,
      canvas,
    );
  }
});

test("contraste das cinco cores explícitas em cada uma das seis paletas (CA12)", () => {
  for (const [identity, theme] of PALETTE_CASES) {
    const get = (name: string) => v2Palette(identity, theme)(name) ?? "";
    const canvas = resolveColor(get("canvas"));
    for (const { code: color } of ACCENTS) {
      const explicit = (name: string) => v2Explicit(theme, color)(name) ?? "";
      const label = (what: string) => `${identity}/${theme} ${color} ${what}`;
      for (const bg of ["canvas", "surface"]) {
        const background = resolveColor(get(bg), canvas);
        expectContrast(label(`sobre ${bg}`), explicit("accent"), background, 4.5, canvas);
        expectContrast(label(`foco sobre ${bg}`), explicit("accent"), background, 3, canvas);
      }
      const accent = resolveColor(explicit("accent"));
      expectContrast(label("on-accent"), explicit("on-accent"), accent, 4.5, canvas);
    }
  }
});

// Arquivos que podem usar os tokens do Cabine v2 enquanto nenhuma tela os adotou (CA9).
const V2_ALLOWED = [/^src\/app\/globals\.css$/, /^src\/app\/cabine-v2\//, /^src\/lib\/cabine-v2\//];
const V2_USAGE = /--v2-|[a-z]-v2-[a-z]/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(entry.name) ? [path] : [];
  });
}

test("só o globals.css e os arquivos do Cabine v2 usam tokens --v2-* ou utilitários v2-* (CA9)", () => {
  const offenders = sourceFiles(resolve(process.cwd(), "src"))
    .map((path) => relative(process.cwd(), path).split(sep).join("/"))
    .filter((path) => !V2_ALLOWED.some((allowed) => allowed.test(path)))
    .filter((path) => !/\.test\.tsx?$/.test(path))
    .filter((path) => V2_USAGE.test(readFileSync(path, "utf8")));
  expect(offenders).toEqual([]);
});
