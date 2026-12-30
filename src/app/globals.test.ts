import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

import { expect, test } from "vitest";

import {
  contrastRatio,
  hexToRgb,
  isInSrgbGamut,
  parseOklch,
  relativeLuminance,
  resolveColor,
  type Rgb,
} from "@/lib/cabine-v2/contrast";
import { COLOR_TOKENS, EXPLICIT_ACCENTS, NIGHT_TOKENS, PALETTES } from "@/lib/cabine-v2/tokens";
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
  "atmosphere",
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
    // Os dois códigos do Caderno dividem a mesma fonte.
    const font = identity === "sketch-board" ? "sketch" : identity;
    expect(get("font-display")).toContain(`var(--font-v2-${font}`);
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

// Fundo atmosférico (SPEC-64, CA13 e CA14): a cor mais extrema do gradiente, testada como fundo.
test("cada paleta define --v2-atmosphere em oklch() e cada identidade, um --v2-backdrop só de gradientes (CA13)", () => {
  for (const [identity, theme] of PALETTE_CASES) {
    const value = v2Palette(identity, theme)("atmosphere") ?? "";
    expect(value, `${identity}/${theme}`).toMatch(/^oklch\(/);
    expect(isInSrgbGamut(parseOklch(value)), `${identity}/${theme}`).toBe(true);
    expect(value).toBe(PALETTES[identity][theme].atmosphere);
  }
  const kinds = {
    precision: "repeating-linear-gradient(",
    ambient: "linear-gradient(",
    cockpit: "radial-gradient(",
    relay: "linear-gradient(",
    station: "radial-gradient(",
    groove: "repeating-radial-gradient(",
    dock: "linear-gradient(",
    eva: "repeating-linear-gradient(",
    scifi: "radial-gradient(",
    cosmic: "repeating-linear-gradient(",
    glass: "linear-gradient(",
    neobrutal: "repeating-linear-gradient(",
    sketch: "repeating-linear-gradient(",
    "sketch-board": "radial-gradient(",
  };
  for (const { code: identity } of IDENTITIES) {
    const backdrop = token(block(`[data-identity="${identity}"]`), "v2-backdrop") ?? "";
    expect(
      backdrop.replace(/\(\s+/g, "(").startsWith(kinds[identity]),
      `${identity}: ${backdrop}`,
    ).toBe(true);
    expect(backdrop).not.toMatch(/url\(/);
    // Só o canvas e a atmosfera da própria paleta entram no gradiente.
    const colors = backdrop.match(/var\(--[a-z0-9-]+\)|#[0-9a-f]+|oklch\(|rgb/gi) ?? [];
    expect(new Set(colors)).toEqual(new Set(["var(--v2-canvas)", "var(--v2-atmosphere)"]));
  }
});

test("contraste dos tokens v2 sobre a atmosfera, inclusive as cores explícitas e a superfície translúcida (CA13)", () => {
  for (const [identity, theme] of PALETTE_CASES) {
    const get = (name: string) => v2Palette(identity, theme)(name) ?? "";
    const canvas = resolveColor(get("canvas"));
    const atmosphere = resolveColor(get("atmosphere"), canvas);
    const label = (fg: string) => `${identity}/${theme} ${fg} sobre atmosphere`;
    for (const fg of ["foreground", "muted", "accent", "danger"]) {
      expectContrast(label(fg), get(fg), atmosphere, 4.5, atmosphere);
    }
    expectContrast(label("focus"), get("accent"), atmosphere, 3, atmosphere);
    for (const { code: color } of ACCENTS) {
      const accent = v2Explicit(theme, color)("accent") ?? "";
      expectContrast(label(color), accent, atmosphere, 4.5, atmosphere);
      expectContrast(label(`foco ${color}`), accent, atmosphere, 3, atmosphere);
    }
    // A superfície translúcida do ambient fica sobre a atmosfera: os cartões do painel Hoje
    // (SPEC-65, CA14) põem nela texto, acento, erro, foco e as cores explícitas.
    const surface = resolveColor(get("surface"), atmosphere);
    const onSurface = (fg: string) => `${identity}/${theme} ${fg} sobre surface na atmosphere`;
    for (const fg of ["foreground", "muted", "accent", "danger"]) {
      expectContrast(onSurface(fg), get(fg), surface, 4.5, surface);
    }
    expectContrast(onSurface("focus"), get("accent"), surface, 3, surface);
    for (const { code: color } of ACCENTS) {
      const accent = v2Explicit(theme, color)("accent") ?? "";
      expectContrast(onSurface(color), accent, surface, 4.5, surface);
      expectContrast(onSurface(`foco ${color}`), accent, surface, 3, surface);
    }
  }
});

test("os tokens v1 dos painéis têm 4,5:1 sobre o canvas e a atmosfera de cada paleta v2 (CA14)", () => {
  for (const [identity, theme] of PALETTE_CASES) {
    const get = (name: string) => v2Palette(identity, theme)(name) ?? "";
    const base = block(theme === "dark" ? ".dark" : ":root");
    // O Quadro de escola redefine no próprio bloco os textos v1 que não passariam no verde (#164).
    const own = block(`[data-identity="${identity}"].${theme}`);
    const v1 = (name: string) => token(own, name) ?? token(base, name) ?? "";
    const canvas = resolveColor(get("canvas"));
    const backgrounds = { canvas, atmosphere: resolveColor(get("atmosphere"), canvas) };
    const v1Colors: [string, string][] = [
      ["--foreground", v1("foreground")],
      ["--muted-foreground", v1("muted-foreground")],
      ["--destructive", v1("destructive")],
      ...ACCENTS.map(
        ({ code }) =>
          [`--accent ${code}`, EXPECTED[code][theme as "light" | "dark"]] as [string, string],
      ),
    ];
    for (const [bgName, bg] of Object.entries(backgrounds)) {
      for (const [name, value] of v1Colors) {
        expectContrast(`${identity}/${theme} v1 ${name} sobre ${bgName}`, value, bg, 4.5, bg);
      }
    }
  }
});

// Reserva do shell do carrossel (SPEC-64, CA9): todo painel usa a moldura comum.
test("as variáveis --shell-* existem nas duas formas, e nenhum painel mantém a moldura antiga (CA9)", () => {
  const root = css.match(/\n:root \{([^}]*)\}/)?.[1] ?? "";
  for (const name of ["inset-top", "inset-right", "inset-bottom", "inset-left", "notice-top"]) {
    expect(token(root, `shell-${name}`), `--shell-${name}`).toBeDefined();
  }
  expect(css).toMatch(/@media \(width >= 600px\) \{\s*:root \{\s*--shell-inset-bottom:/);

  const frame = readFileSync(
    resolve(process.cwd(), "src/components/carousel/panel-frame.ts"),
    "utf8",
  );
  for (const side of ["top", "right", "bottom", "left"]) {
    expect(frame).toContain(`--shell-inset-${side}`);
  }
  const oldFrame =
    /\+3rem\)\]|\+2\.75rem\)\]|portrait:pt-\[calc\(env\(safe-area-inset-top\)\+4rem\)\]/;
  const offenders = sourceFiles(resolve(process.cwd(), "src/components"))
    .map((path) => relative(process.cwd(), path).split(sep).join("/"))
    .filter((path) => !/\.test\.tsx?$/.test(path))
    .filter((path) => oldFrame.test(readFileSync(path, "utf8")));
  expect(offenders).toEqual([]);
});

// Arquivos que podem usar os tokens do Cabine v2: os da SPEC-63 e as telas que já adotaram o
// v2 (SPEC-64: o shell do carrossel e /settings). Os painéis continuam fora (CA33).
const V2_ALLOWED = [
  // SPEC-122, #130, #138, #140, #154 e #164: peças das identidades com componentes próprios.
  /^src\/components\/(eva|evangelion|scifi|scificn|cosmic|cosmic-ui|glass|glass-ui|neobrutal|neobrutalism|sketch|sketchbook-ui)\//,
  /^src\/app\/globals\.css$/,
  /^src\/app\/cabine-v2\//,
  /^src\/lib\/cabine-v2\//,
  /^src\/components\/cabine-v2\//,
  /^src\/components\/carousel\/carousel(-nav)?\.tsx$/,
  /^src\/app\/page\.tsx$/,
  /^src\/app\/panel-deck\.tsx$/,
  /^src\/app\/settings\//,
  /^src\/app\/preferences-alert\.tsx$/,
  /^src\/app\/sign-out-button\.tsx$/,
  // SPEC-65: painel Hoje, o clima resumido dele e a prop `palette` do SourceStatus.
  /^src\/components\/today\//,
  /^src\/components\/weather\/weather-summary\.tsx$/,
  /^src\/components\/runtime\/source-status\.tsx$/,
  // SPEC-69: painel Agenda.
  /^src\/components\/agenda\//,
  // SPEC-70: painel Tarefas.
  /^src\/components\/tasks\//,
  // SPEC-67: painel Clima e os ícones dele (o weather-icon.tsx continua no Cabine atual).
  /^src\/components\/weather\/weather-(panel|glyph)\.tsx$/,
  // SPEC-68: painel Produtividade e o aviso global de conclusão.
  /^src\/components\/productivity\//,
  // SPEC-66: painel Spotify, os diálogos de playlists e dispositivos e a seção de /settings.
  /^src\/components\/spotify\//,
  // SPEC-71: painel Mapa Windy.
  /^src\/components\/windy-map\//,
  // SPEC-86: painel Central de Atenção.
  /^src\/components\/attention\//,
  // SPEC-72: login e modo noturno.
  /^src\/app\/login\//,
  /^src\/components\/night-mode\//,
  // SPEC-93: componentes compartilhados da Cabine v3.
  /^src\/components\/ui\//,
];
const V2_USAGE = /--v2-|[a-z]-v2-[a-z]/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(entry.name) ? [path] : [];
  });
}

const TODAY_V2_FILES = [
  "src/components/today/today-panel.tsx",
  "src/components/today/next-event-card.tsx",
  "src/components/today/day-tasks-card.tsx",
  "src/components/weather/weather-summary.tsx",
];
const V1_UTILITIES =
  /(?<![\w-])(text-foreground|text-muted-foreground|text-destructive|text-accent|bg-card|border-border|rounded-card|outline-ring)(?![\w-])|GHOST_LINK_CLASS/g;

test("o painel Hoje não usa mais utilitários do Cabine atual nem o GHOST_LINK_CLASS (CA6 da SPEC-65)", () => {
  const offenders = TODAY_V2_FILES.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
      "V2_GHOST_LINK_CLASS",
      "",
    );
    return [...source.matchAll(V1_UTILITIES)].map((match) => `${path}: ${match[0]}`);
  });
  expect(offenders).toEqual([]);
});

// SPEC-69 (CA11): a Agenda também deixa as cores, a borda, o raio e o foco do Cabine atual.
const AGENDA_V1_UTILITIES =
  /(?<![\w-])(text-foreground|text-muted-foreground|text-destructive|text-accent|bg-accent|bg-muted|bg-card|border-border|border-accent|rounded-base|rounded-card|outline-ring)(?![\w-])|GHOST_LINK_CLASS/g;

test("o painel Agenda não usa mais utilitários do Cabine atual nem o GHOST_LINK_CLASS (CA11 da SPEC-69)", () => {
  const path = "src/components/agenda/agenda-panel.tsx";
  const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
    "V2_GHOST_LINK_CLASS",
    "",
  );
  expect([...source.matchAll(AGENDA_V1_UTILITIES)].map((match) => match[0])).toEqual([]);
  expect(source).toContain('palette="v2"');
});

// SPEC-70 (CA13): o painel Tarefas também deixa as cores, a borda, o raio e o foco do Cabine atual.
const TASKS_V2_FILES = [
  "src/components/tasks/tasks-panel.tsx",
  "src/components/tasks/task-list.tsx",
  "src/components/tasks/complete-task-button.tsx",
  "src/components/tasks/create-task-link.tsx",
];
const TASKS_V1_UTILITIES =
  /(?<![\w-])(text-foreground|text-muted-foreground|text-destructive|text-accent|bg-accent|bg-muted|bg-card|border-border|divide-border|border-accent|rounded-base|rounded-card|outline-ring)(?![\w-])|GHOST_LINK_CLASS/g;

test("o painel Tarefas não usa mais utilitários do Cabine atual nem o GHOST_LINK_CLASS (CA13 da SPEC-70)", () => {
  const offenders = TASKS_V2_FILES.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
      "V2_GHOST_LINK_CLASS",
      "",
    );
    return [...source.matchAll(TASKS_V1_UTILITIES)].map((match) => `${path}: ${match[0]}`);
  });
  expect(offenders).toEqual([]);
  expect(readFileSync(resolve(process.cwd(), TASKS_V2_FILES[0]), "utf8")).toContain('palette="v2"');
});

// SPEC-67 (CA11): o painel Clima e os ícones dele também deixam o Cabine atual.
const ATTENTION_V2_FILES = [
  "src/components/attention/attention-panel.tsx",
  "src/components/attention/attention-summary.tsx",
  "src/components/attention/attention-filters.tsx",
  "src/components/attention/attention-list.tsx",
  "src/components/attention/attention-item.tsx",
  "src/components/attention/attention-empty.tsx",
];

test("o painel Central de Atenção usa só o Cabine v2 (SPEC-86)", () => {
  const offenders = ATTENTION_V2_FILES.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
      "V2_GHOST_LINK_CLASS",
      "",
    );
    return [...source.matchAll(TASKS_V1_UTILITIES)].map((match) => `${path}: ${match[0]}`);
  });
  expect(offenders).toEqual([]);
  expect(readFileSync(resolve(process.cwd(), ATTENTION_V2_FILES[0]), "utf8")).toContain(
    'palette="v2"',
  );
});

const WEATHER_V2_FILES = [
  "src/components/weather/weather-panel.tsx",
  "src/components/weather/weather-glyph.tsx",
];

test("o painel Clima não usa mais utilitários do Cabine atual nem o GHOST_LINK_CLASS (CA11 da SPEC-67)", () => {
  const offenders = WEATHER_V2_FILES.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
      "V2_GHOST_LINK_CLASS",
      "",
    );
    return [...source.matchAll(TASKS_V1_UTILITIES)].map((match) => `${path}: ${match[0]}`);
  });
  expect(offenders).toEqual([]);
  expect(readFileSync(resolve(process.cwd(), WEATHER_V2_FILES[0]), "utf8")).toContain(
    'palette="v2"',
  );
});

test("só o globals.css, os arquivos do Cabine v2 e as telas que o adotaram usam tokens --v2-* ou utilitários v2-* (CA9 da SPEC-63, CA33)", () => {
  const offenders = sourceFiles(resolve(process.cwd(), "src"))
    .map((path) => relative(process.cwd(), path).split(sep).join("/"))
    .filter((path) => !V2_ALLOWED.some((allowed) => allowed.test(path)))
    .filter((path) => !/\.test\.tsx?$/.test(path))
    .filter((path) => V2_USAGE.test(readFileSync(path, "utf8")));
  expect(offenders).toEqual([]);
});

// SPEC-68 (CA10): o painel Produtividade e o aviso global também deixam o Cabine atual.
const PRODUCTIVITY_V1_UTILITIES =
  /(?<![\w-])(text-foreground|text-muted-foreground|text-destructive|text-accent|text-primary-foreground|bg-primary|bg-accent|bg-muted|bg-card|border-border|border-accent|rounded-base|rounded-card|outline-ring|shadow-primary-hover)(?![\w-])|GHOST_LINK_CLASS/g;

test("o painel Produtividade não usa mais utilitários do Cabine atual nem o GHOST_LINK_CLASS (CA10 da SPEC-68)", () => {
  const dir = "src/components/productivity";
  const files = readdirSync(resolve(process.cwd(), dir))
    .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
    .map((name) => `${dir}/${name}`);
  expect(files).toContain(`${dir}/productivity-global-notice.tsx`);
  const offenders = files.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
      "V2_GHOST_LINK_CLASS",
      "",
    );
    return [...source.matchAll(PRODUCTIVITY_V1_UTILITIES)].map((match) => `${path}: ${match[0]}`);
  });
  expect(offenders).toEqual([]);
  expect(readFileSync(resolve(process.cwd(), `${dir}/productivity-panel.tsx`), "utf8")).toContain(
    'palette="v2"',
  );
});

// SPEC-66 (CA10): o painel Spotify e os diálogos também deixam o Cabine atual. O verde do logo
// (#1DB954) é a única cor literal.
test("o painel Spotify não usa mais utilitários do Cabine atual nem o GHOST_LINK_CLASS (CA10 da SPEC-66)", () => {
  const dir = "src/components/spotify";
  const files = readdirSync(resolve(process.cwd(), dir))
    .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
    .map((name) => `${dir}/${name}`);
  expect(files).toContain(`${dir}/spotify-library-dialog.tsx`);
  const offenders = files.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
      "V2_GHOST_LINK_CLASS",
      "",
    );
    return [...source.matchAll(PRODUCTIVITY_V1_UTILITIES)].map((match) => `${path}: ${match[0]}`);
  });
  expect(offenders).toEqual([]);
  const literals = files.flatMap((path) =>
    [...readFileSync(resolve(process.cwd(), path), "utf8").matchAll(/#[0-9a-f]{3,8}\b/gi)].map(
      (match) => match[0].toUpperCase(),
    ),
  );
  expect(new Set(literals)).toEqual(new Set(["#1DB954"]));
  expect(readFileSync(resolve(process.cwd(), `${dir}/spotify-panel.tsx`), "utf8")).toContain(
    'palette="v2"',
  );
});

// SPEC-71 (CA11): o painel Mapa Windy também deixa o Cabine atual, sem cor literal.
test("o painel Mapa Windy não usa mais utilitários do Cabine atual nem o GHOST_LINK_CLASS (CA11 da SPEC-71)", () => {
  const dir = "src/components/windy-map";
  const files = readdirSync(resolve(process.cwd(), dir))
    .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
    .map((name) => `${dir}/${name}`);
  expect(files).toContain(`${dir}/windy-map-panel.tsx`);
  const offenders = files.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8").replaceAll(
      "V2_GHOST_LINK_CLASS",
      "",
    );
    return [
      ...[...source.matchAll(PRODUCTIVITY_V1_UTILITIES)].map((match) => `${path}: ${match[0]}`),
      ...[...source.matchAll(/#[0-9a-f]{3,8}\b|rgb\(|oklch\(/gi)].map(
        (match) => `${path}: ${match[0]}`,
      ),
    ];
  });
  expect(offenders).toEqual([]);
});

// SPEC-72 (CA10): escada de baixo brilho do modo noturno por identidade, igual nos dois temas.
// Nenhum token fica mais claro que o #8f8f8f da SPEC-25; os de texto têm 4,5:1 sobre o preto.
test("os tokens --v2-night-* têm luminância ≤ a do #8f8f8f e contraste ≥ 4,5:1 sobre o preto (CA10 da SPEC-72)", () => {
  const ceiling = relativeLuminance(hexToRgb("#8f8f8f"));
  for (const { code: identity } of IDENTITIES) {
    const body = block(`[data-identity="${identity}"]`);
    const canvas = token(body, "v2-night-canvas");
    expect(canvas, identity).toBe("#000000");
    const black = hexToRgb("#000000");
    for (const name of ["v2-night-foreground", "v2-night-muted"]) {
      const value = token(body, name) ?? "";
      expect(value, `${identity} ${name}`).toMatch(/^oklch\(/);
      expect(isInSrgbGamut(parseOklch(value)), `${identity} ${name}`).toBe(true);
      const rgb = resolveColor(value);
      expect(relativeLuminance(rgb), `${identity} ${name}`).toBeLessThanOrEqual(ceiling);
      expectContrast(`${identity} ${name}`, value, black, 4.5, black);
    }
    // Os dois temas herdam o mesmo bloco: nenhum bloco de tema redefine a escada noturna.
    for (const { code: theme } of THEMES) {
      expect(block(`[data-identity="${identity}"].${theme}`)).not.toMatch(/--v2-night-/);
    }
  }
  // A escada antiga da SPEC-25 saiu.
  expect(css).not.toMatch(/--night-(background|foreground|muted)/);
});

// SPEC-93 (item 9): o espelho NIGHT_TOKENS, lido pelo `make ds-tokens`, é igual ao CSS.
test("NIGHT_TOKENS espelha os --v2-night-* do globals.css", () => {
  for (const { code: identity } of IDENTITIES) {
    const body = block(`[data-identity="${identity}"]`);
    for (const [name, value] of Object.entries(NIGHT_TOKENS[identity])) {
      expect(token(body, `v2-${name}`), `${identity} ${name}`).toBe(value);
    }
  }
});

// SPEC-93 (CA8): selos do trilho. O número do selo da Atenção (on-danger sobre danger) tem
// 4,5:1; os selos gráficos (danger e accent) têm 3:1 sobre o canvas e sobre o item atual.
test("os selos do trilho têm contraste nas seis paletas (CA8 da SPEC-93)", () => {
  for (const { code: identity } of IDENTITIES) {
    for (const { code: theme } of THEMES) {
      const palette = PALETTES[identity][theme];
      const canvas = resolveColor(palette.canvas);
      const label = `${identity} ${theme}`;
      expectContrast(
        `${label} on-danger/danger`,
        palette["on-danger"],
        resolveColor(palette.danger),
        4.5,
        canvas,
      );
      for (const background of ["canvas", "surface-raised"] as const) {
        const base = resolveColor(palette[background], canvas);
        for (const mark of ["danger", "accent"] as const) {
          expectContrast(`${label} ${mark}/${background}`, palette[mark], base, 3, canvas);
        }
      }
    }
  }
});

// SPEC-72 (CA16): o login e o modo noturno deixam o Cabine atual, sem cor literal.
const TRANSVERSAL_V1_UTILITIES =
  /(?<![\w-])(bg-background|bg-muted|bg-primary|text-primary-foreground|text-foreground|text-muted-foreground|text-destructive|border-border|border-destructive|rounded-base|rounded-card|outline-ring|shadow-primary-hover|[a-z]+-night-(background|foreground|muted))(?![\w-])|(?<!V2_)GHOST_LINK_CLASS/g;

test("o login e o modo noturno não usam mais utilitários do Cabine atual (CA16 da SPEC-72)", () => {
  const files = ["src/app/login", "src/components/night-mode"].flatMap((dir) =>
    readdirSync(resolve(process.cwd(), dir))
      .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
      .map((name) => `${dir}/${name}`),
  );
  expect(files).toContain("src/app/login/login-form.tsx");
  expect(files).toContain("src/components/night-mode/night-mode-layer.tsx");
  const offenders = files.flatMap((path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8");
    return [
      ...[...source.matchAll(TRANSVERSAL_V1_UTILITIES)].map((match) => `${path}: ${match[0]}`),
      ...[...source.matchAll(/#[0-9a-f]{3,8}\b|rgb\(|oklch\(/gi)].map(
        (match) => `${path}: ${match[0]}`,
      ),
    ];
  });
  expect(offenders).toEqual([]);
});

// Expressão de hardware do Relay (SPEC-101, CA7): só sombra e borda, sem imagem nem filter, e só
// dentro de [data-identity="relay"].
test("os utilitários do Relay não usam imagem nem filter, e o visor tem contraste (CA7 da SPEC-101)", () => {
  for (const name of ["relay-visor", "relay-key", "relay-key-pressed"]) {
    const body = css.match(new RegExp(`@utility ${name} \\{([^}]*)\\}`))?.[1];
    expect(body, name).toBeDefined();
    expect(body).not.toMatch(/url\(|filter/);
  }
  expect(css).toMatch(/@custom-variant relay \(&:where\(\[data-identity="relay"\]/);
  // As três herdam a expressão em cartões do Cockpit pela variante `cockpit:`.
  const cockpit = css.match(/@custom-variant cockpit \(([^;]+)\);/)?.[1] ?? "";
  for (const identity of [
    "cockpit",
    "relay",
    "station",
    "groove",
    "dock",
    "eva",
    "scifi",
    "cosmic",
    "glass",
    "neobrutal",
    "sketch",
    "sketch-board",
  ]) {
    expect(cockpit).toContain(`[data-identity="${identity}"] *`);
  }
  // Os blocos do visor vêm depois dos blocos de paleta e de noite com o mesmo seletor.
  const visors = [...css.matchAll(/--relay-visor:\s*([^;]+);/g)].map((match) => match[1]);
  const text = css.match(/--relay-visor-foreground:\s*([^;]+);/)?.[1] ?? "";
  expect(visors).toHaveLength(2);
  for (const visor of visors) {
    expect(contrastRatio(resolveColor(text), resolveColor(visor))).toBeGreaterThanOrEqual(7);
  }
});
