import { expect, test, type Page } from "@playwright/test";

import { EXPLICIT_ACCENTS, PALETTES } from "@/lib/cabine-v2/tokens";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { AUTH_FILE } from "./test-user";

// Testes de ponta a ponta das fundações do Cabine v2 (SPEC-63), logados, em 667 x 375 px.

const NO_SESSION = { cookies: [], origins: [] };

const IDENTITIES = [
  "precision",
  "ambient",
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
] as const;
const THEMES = ["dark", "light"] as const;

// Tokens do Cabine atual (docs/design.md, "Cores"), que não podem mudar (CA8).
const V1 = {
  dark: {
    "--background": "#010101",
    "--foreground": "#eeeeee",
    "--card": "#070707",
    "--muted": "#161616",
    "--muted-foreground": "#868686",
    "--border": "#2e2e2e",
    "--destructive": "#f14d4c",
    green: "#00c66d",
    blue: "#5c9dff",
    body: "rgb(1, 1, 1)",
  },
  light: {
    "--background": "#f6f3ee",
    "--foreground": "#1c1a17",
    "--card": "#fffdf9",
    "--muted": "#ebe6de",
    "--muted-foreground": "#5f5a52",
    "--border": "#d9d2c6",
    "--destructive": "#b42318",
    green: "#007a3a",
    blue: "#1f5fc4",
    body: "rgb(246, 243, 238)",
  },
} as const;

// Textos v1 que não passariam no contraste sobre o verde do Quadro de escola: o bloco dele os redefine (#164).
const V1_OWN: Record<string, Record<string, string>> = {
  "sketch-board dark": {
    "--muted-foreground": "oklch(0.82 0.025 140)",
    "--destructive": "oklch(0.82 0.09 20)",
  },
};

const V1_NAMES = [
  "--background",
  "--foreground",
  "--card",
  "--muted",
  "--muted-foreground",
  "--accent",
  "--ring",
  "--border",
  "--destructive",
] as const;

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

// Cor CSS → [r, g, b] como o navegador a desenha. O build (Lightning CSS) reescreve as cores
// (encurta hex e troca oklch() por lab() com fallback hex), então a comparação é pela cor, não
// pelo texto.
function rgbOf(page: Page, colors: Record<string, string>) {
  return page.evaluate((input) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("sem canvas 2d");
    const result: Record<string, number[]> = {};
    for (const [name, color] of Object.entries(input)) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "#000";
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      result[name] = [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    }
    return result;
  }, colors);
}

function expectSameColors(
  received: Record<string, number[]>,
  expected: Record<string, number[]>,
  label: string,
) {
  expect(Object.keys(received).sort(), label).toEqual(Object.keys(expected).sort());
  for (const [name, rgb] of Object.entries(expected)) {
    received[name].forEach((channel, i) => {
      expect(
        Math.abs(channel - rgb[i]),
        `${label} ${name}: ${received[name]} × ${rgb}`,
      ).toBeLessThanOrEqual(1);
    });
  }
}

async function v1Tokens(page: Page) {
  const declared = await page.evaluate((names) => {
    const html = getComputedStyle(document.documentElement);
    const tokens: Record<string, string> = {};
    for (const name of names) tokens[name] = html.getPropertyValue(name).trim();
    tokens.body = getComputedStyle(document.body).backgroundColor;
    return tokens;
  }, V1_NAMES);
  return rgbOf(page, declared);
}

function expectedV1(page: Page, theme: "dark" | "light", accent: string | null, identity?: string) {
  const values = V1[theme];
  const accentValue = accent === "blue" ? values.blue : values.green;
  return rgbOf(page, {
    "--background": values["--background"],
    "--foreground": values["--foreground"],
    "--card": values["--card"],
    "--muted": values["--muted"],
    "--muted-foreground": values["--muted-foreground"],
    "--accent": accentValue,
    "--ring": accentValue,
    "--border": values["--border"],
    "--destructive": values["--destructive"],
    body: values.body,
    ...V1_OWN[`${identity} ${theme}`],
  });
}

test.describe("as telas atuais não mudam (CA8)", () => {
  for (const identity of IDENTITIES) {
    for (const theme of THEMES) {
      test(`${identity} · ${theme}: tokens do Cabine atual iguais em / e /settings`, async ({
        page,
      }) => {
        for (const accent of [null, "identity", "blue"]) {
          await setPreferences({ identity, theme, accent });
          for (const path of ["/", "/settings"]) {
            await page.goto(path);
            expectSameColors(
              await v1Tokens(page),
              await expectedV1(page, theme, accent, identity),
              `${path} accent=${accent}`,
            );
          }
        }
      });
    }
  }
});

test.describe("sem sessão", () => {
  test.use({ storageState: NO_SESSION });

  test("/login segue com os tokens escuros do Cabine atual (CA8)", async ({ page }) => {
    await page.goto("/login");
    expectSameColors(await v1Tokens(page), await expectedV1(page, "dark", null), "/login");
  });

  test("GET /cabine-v2 sem sessão redireciona para /login (CA17)", async ({ page }) => {
    await page.goto("/cabine-v2");
    await expect(page).toHaveURL(/\/login$/);
  });
});

function sample(page: Page, identity: string, theme: string) {
  return page.locator(`[data-testid="cabine-v2-sample"][data-identity="${identity}"].${theme}`);
}

async function v2Values(page: Page, identity: string, theme: string) {
  const declared = await sample(page, identity, theme).evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      accent: style.getPropertyValue("--v2-accent").trim(),
      focus: style.getPropertyValue("--v2-focus").trim(),
      canvas: style.getPropertyValue("--v2-canvas").trim(),
    };
  });
  return rgbOf(page, declared);
}

test("cada amostra resolve o acento pela escolha, inclusive a clara dentro do <html> escuro (CA13)", async ({
  page,
}) => {
  for (const accent of [null, "identity", "blue"] as const) {
    await setPreferences({ accent });
    await page.goto("/cabine-v2");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    for (const identity of IDENTITIES) {
      for (const theme of THEMES) {
        const accentValue =
          accent === "blue"
            ? EXPLICIT_ACCENTS[theme].blue.accent
            : PALETTES[identity][theme].accent;
        const expected = await rgbOf(page, {
          accent: accentValue,
          focus: accentValue,
          canvas: PALETTES[identity][theme].canvas,
        });
        expectSameColors(
          await v2Values(page, identity, theme),
          expected,
          `${identity}/${theme} accent=${accent}`,
        );
      }
    }
  }
});

const DISPLAY_FONTS = {
  precision: { family: "JetBrains Mono", weight: "700" },
  ambient: { family: "Geist", weight: "200" },
  cockpit: { family: "Newsreader", weight: "300" },
  relay: { family: "Geist Mono", weight: "500" },
  station: { family: "Geist", weight: "200" },
  groove: { family: "Doto", weight: "600" },
  dock: { family: "JetBrains Mono", weight: "200" },
  eva: { family: "Share Tech Mono", weight: "400" },
  scifi: { family: "IBM Plex Mono", weight: "700" },
  cosmic: { family: "Orbitron", weight: "500" },
  glass: { family: "Geist", weight: "600" },
  neobrutal: { family: "DM Sans", weight: "700" },
  sketch: { family: "Caveat", weight: "700" },
  "sketch-board": { family: "Caveat", weight: "700" },
} as const;
const DISPLAY_FAMILIES = [
  "JetBrains Mono",
  "Geist",
  "Newsreader",
  "Geist Mono",
  "Doto",
  "Share Tech Mono",
  "IBM Plex Mono",
  "Orbitron",
  "DM Sans",
  "Caveat",
];

test("o display de cada identidade usa a própria fonte e o peso da tabela, e o corpo usa Atkinson (CA14)", async ({
  page,
}) => {
  await page.goto("/cabine-v2");
  await page.evaluate(() => document.fonts.ready);
  for (const identity of IDENTITIES) {
    const { family, weight } = DISPLAY_FONTS[identity];
    for (const theme of THEMES) {
      const current = sample(page, identity, theme);
      const display = await current.getByTestId("display-clock").evaluate((element) => {
        const style = getComputedStyle(element);
        return { family: style.fontFamily, weight: style.fontWeight };
      });
      expect(display.family, `${identity}/${theme}`).toContain(family);
      expect(display.weight, `${identity}/${theme}`).toBe(weight);
      const body = await current
        .getByTestId("body-text")
        .evaluate((element) => getComputedStyle(element).fontFamily);
      expect(body).toContain("Atkinson Hyperlegible Next");
    }
    const loaded = await page.evaluate(
      ({ family, weight }) => document.fonts.check(`${weight} 60px "${family}"`),
      { family, weight },
    );
    expect(loaded, `${family} carregada`).toBe(true);
  }
});

test("os números display não pulam: 00:00 e 11:11 têm a mesma largura (CA15)", async ({ page }) => {
  await page.goto("/cabine-v2");
  await page.evaluate(() => document.fonts.ready);
  // Com `preload: false`, o `fonts.ready` pode resolver antes de o navegador pedir a face de cada
  // peso (duas instâncias da Geist desde a SPEC-101). Carrega cada fonte display com o
  // peso da identidade e confere que carregou, para medir a fonte certa e não o fallback.
  for (const { family, weight } of Object.values(DISPLAY_FONTS)) {
    const loaded = await page.evaluate(
      async ({ family, weight }) => {
        await document.fonts.load(`${weight} 60px "${family}"`, "0123456789:");
        return document.fonts.check(`${weight} 60px "${family}"`, "0123456789:");
      },
      { family, weight },
    );
    expect(loaded, `${family} ${weight} carregada`).toBe(true);
  }
  const results: string[] = [];
  const failures: string[] = [];
  for (const identity of IDENTITIES) {
    // A Orbitron, a DM Sans e a Caveat não têm algarismos tabulares: na `cosmic`, na `neobrutal` e na `sketch`, cada um
    // vai numa célula de largura fixa, medida no arquivo de cada uma.
    if (["cosmic", "neobrutal", "sketch", "sketch-board"].includes(identity)) continue;
    const widths = await sample(page, identity, "dark")
      .getByTestId("display-clock")
      .evaluate((clock) => {
        const measure = (text: string) => {
          const probe = document.createElement("span");
          probe.className = clock.className;
          probe.style.display = "inline-block";
          probe.textContent = text;
          clock.parentElement?.appendChild(probe);
          const width = probe.getBoundingClientRect().width;
          probe.remove();
          return width;
        };
        return [measure("00:00"), measure("11:11")];
      });
    const line = `${identity}: ${widths.map((width) => width.toFixed(2)).join(" × ")}`;
    results.push(line);
    if (Math.abs(widths[0] - widths[1]) > 0.5) failures.push(line);
  }
  expect(failures, results.join("; ")).toEqual([]);
});

async function stylesheetsOf(page: Page, path: string) {
  const response = await page.request.get(path);
  expect(response.ok(), path).toBe(true);
  const html = await response.text();
  const hrefs = [...html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)].map((match) => match[1]);
  const sheets = await Promise.all(
    hrefs.map(async (href) => (await page.request.get(href.replaceAll("&amp;", "&"))).text()),
  );
  return [html, ...sheets].join("\n");
}

// Arquivo de cada fonte display, tirado das regras @font-face do CSS da rota.
async function displayFontFiles(page: Page, path: string) {
  const css = await stylesheetsOf(page, path);
  const files: Record<string, string[]> = {};
  for (const [, face] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const family = face.match(
      /font-family:\s*"?(JetBrains Mono|Geist Mono|Geist|Newsreader|Doto|Share Tech Mono|IBM Plex Mono|Orbitron|DM Sans|Caveat)"?\s*[;}]/,
    )?.[1];
    if (!family) continue;
    const urls = [...face.matchAll(/url\(([^)]+)\)/g)].map((url) => url[1].split("/").at(-1)!);
    files[family] = [...(files[family] ?? []), ...urls];
  }
  return files;
}

// SPEC-65 (CA16): as fontes ficam no layout raiz sem preload, e o navegador só baixa a fonte
// que renderiza. Substitui o "o / não cita as famílias" do CA16 da SPEC-63 e do CA32 da SPEC-64.
test("o / baixa só a fonte display da identidade ativa, e o /login nenhuma (CA16, CA32 da SPEC-64, CA16 da SPEC-65)", async ({
  page,
  browser,
}) => {
  const files = await displayFontFiles(page, "/");
  for (const family of DISPLAY_FAMILIES) {
    expect(files[family]?.length ?? 0, `/ declara ${family}`).toBeGreaterThan(0);
  }
  const familyOf = (url: string) =>
    Object.entries(files).find(([, names]) => names.some((name) => url.endsWith(name)))?.[0];

  // Um contexto novo por identidade: cache frio, sem nada herdado da navegação anterior.
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    const context = await browser.newContext({ storageState: AUTH_FILE });
    const fresh = await context.newPage();
    const downloaded: string[] = [];
    fresh.on("request", (request) => {
      const family = familyOf(request.url());
      if (family) downloaded.push(`${family} ${request.url().split("/").at(-1)}`);
    });
    await fresh.goto("/");
    await expect(fresh.getByRole("region", { name: "Hoje" }).locator("time").first()).toBeVisible();
    await fresh.evaluate(() => document.fonts.ready);

    const expected = DISPLAY_FONTS[identity].family;
    expect(
      [...new Set(downloaded.map((entry) => entry.split(" ").slice(0, -1).join(" ")))],
      `${identity}: ${downloaded.join(", ")}`,
    ).toEqual([expected]);
    const loaded = await fresh.evaluate(() =>
      [...document.fonts]
        .filter((face) =>
          [
            "JetBrains Mono",
            "Geist",
            "Newsreader",
            "Geist Mono",
            "Doto",
            "Share Tech Mono",
            "IBM Plex Mono",
            "Orbitron",
            "DM Sans",
            "Caveat",
          ].includes(face.family.replaceAll('"', "")),
        )
        .filter((face) => face.status === "loaded")
        .map((face) => face.family.replaceAll('"', "")),
    );
    expect([...new Set(loaded)], identity).toEqual([expected]);
    await context.close();
  }

  const anonymous = await browser.newContext({ storageState: NO_SESSION });
  const loginPage = await anonymous.newPage();
  const loginDownloads: string[] = [];
  loginPage.on("request", (request) => {
    const family = familyOf(request.url());
    if (family) loginDownloads.push(family);
  });
  await loginPage.goto("/login");
  await loginPage.evaluate(() => document.fonts.ready);
  expect(loginDownloads, "/login").toEqual([]);
  await anonymous.close();

  // A amostra e o seletor de /settings citam as três.
  for (const path of ["/cabine-v2", "/settings"]) {
    const content = await stylesheetsOf(page, path);
    for (const family of DISPLAY_FAMILIES) {
      expect(content.includes(family), `${path} cita ${family}`).toBe(true);
    }
  }
});

const HEADINGS = [
  "Precision Instrument · Escuro",
  "Ambient Intelligence · Escuro",
  "Personal Cockpit · Escuro",
  "Relay · Escuro",
  "Estação · Escuro",
  "Groove · Escuro",
  "Focus Dock · Escuro",
  "Evangelion · Escuro",
  "Sci-Fi · Escuro",
  "Cosmic · Escuro",
  "Glass · Escuro",
  "Neobrutal · Escuro",
  "Caderno · Escuro",
  "Caderno, quadro · Escuro",
  "Precision Instrument · Claro",
  "Ambient Intelligence · Claro",
  "Personal Cockpit · Claro",
  "Relay · Claro",
  "Estação · Claro",
  "Groove · Claro",
  "Focus Dock · Claro",
  "Evangelion · Claro",
  "Sci-Fi · Claro",
  "Cosmic · Claro",
  "Glass · Claro",
  "Neobrutal · Claro",
  "Caderno · Claro",
  "Caderno, quadro · Claro",
];

test("a amostra mostra as vinte e oito paletas com tipografia, tokens e estados, sem link na navegação (CA18)", async ({
  page,
}) => {
  await page.goto("/cabine-v2");
  await expect(page.getByRole("heading", { level: 1, name: "Cabine v2 · amostra" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(HEADINGS);

  for (const name of HEADINGS) {
    const region = page.getByRole("region", { name });
    await expect(region.getByTestId("display-clock")).toHaveText("10:46");
    await expect(region.getByText("23°")).toBeVisible();
    await expect(region.getByText("25:00")).toBeVisible();
    await expect(region.getByTestId("body-text")).toContainText("Ação, coração, pão, maçã");
    const tokens = region.getByRole("list", { name: "Tokens de cor" }).getByRole("listitem");
    await expect(tokens).toHaveCount(11);
    await expect(tokens.first()).toContainText("--v2-canvas");
    await expect(tokens.first()).toContainText(/oklch\(/);
    await expect(region.getByRole("button", { name: "Iniciar" })).toBeVisible();
    await expect(region.getByText("Em foco")).toBeVisible();
    await expect(region.getByText("Falha ao atualizar")).toBeVisible();
    await expect(region.getByRole("button", { name: "Exemplo de foco" })).toBeVisible();
  }

  // Foco pelo teclado: Iniciar, depois Exemplo de foco, na primeira amostra.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const focusButton = page
    .getByRole("region", { name: HEADINGS[0] })
    .getByRole("button", { name: "Exemplo de foco" });
  await expect(focusButton).toBeFocused();
  const ring = await focusButton.evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--v2-focus)";
    element.parentElement?.appendChild(probe);
    const expected = getComputedStyle(probe).color;
    probe.remove();
    const style = getComputedStyle(element);
    return { width: style.outlineWidth, color: style.outlineColor, expected };
  });
  expect(ring.width).toBe("3px");
  expect(ring.color).toBe(ring.expected);

  for (const path of ["/", "/settings"]) {
    await page.goto(path);
    await expect(page.locator('a[href="/cabine-v2"]')).toHaveCount(0);
  }
});

test("a amostra não tem rolagem horizontal nas quatro viewports do PRD (CA19)", async ({
  page,
}) => {
  for (const [width, height] of [
    [667, 375],
    [844, 390],
    [390, 844],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/cabine-v2");
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth, `${width}×${height}`).toBeLessThanOrEqual(clientWidth);
  }
});
