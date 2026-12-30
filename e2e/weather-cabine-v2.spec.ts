import { expect, test, type Locator, type Page } from "@playwright/test";

import { PALETTES } from "@/lib/cabine-v2/tokens";

import { clearPreferences, closeDb, setPreferences } from "./db";
import {
  openMeteoCalls,
  openMeteoForecast,
  resetOpenMeteo,
  setOpenMeteoState,
  type OpenMeteoForecast,
} from "./open-meteo";

// Painel Clima no Cabine v2 (SPEC-67): composição, condição atual, escala comum, mín/máx
// explícitos, alvos de 44 px, rolagem e colisão nos piores casos, expressão por identidade,
// estados, texto malicioso e movimento, nas 3 identidades × 4 viewports.

test.use({ timezoneId: "America/Sao_Paulo" });

type Rect = { x: number; y: number; width: number; height: number };

const NOW = new Date("2026-01-15T10:30:00-03:00");
// Intervalo de atualização do clima (15 min): depois dele, a busca seguinte acontece.
const INTERVAL = "16:00";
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
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const DISPLAY = {
  precision: "JetBrains Mono",
  ambient: "Geist",
  cockpit: "Newsreader",
  relay: "Geist Mono",
  station: "Geist",
  groove: "Doto",
  dock: "JetBrains Mono",
  eva: "Share Tech Mono",
  scifi: "IBM Plex Mono",
  cosmic: "Orbitron",
  glass: "Geist",
  neobrutal: "DM Sans",
  sketch: "Caveat",
  "sketch-board": "Caveat",
} as const;
const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
// Nome no limite de 40 caracteres.
const LONG_NAME = "Vila Bela da Santíssima Trindade (MT) BR";

// Pior caso: "-12°" e dias de -15° a 41°.
const extreme = (nulls = false) =>
  openMeteoForecast({
    currentTemperature: -12,
    currentCode: 71,
    days: [
      { date: "2026-01-15", code: 71, min: -15, max: -5 },
      { date: "2026-01-16", code: 3, min: nulls ? null : -8, max: 4 },
      { date: "2026-01-17", code: 2, min: 2, max: 18 },
      { date: "2026-01-18", code: 0, min: nulls ? null : 20, max: nulls ? null : 35 },
      { date: "2026-01-19", code: 95, min: 28, max: 41 },
    ],
  });

function panel(page: Page) {
  return page.getByRole("region", { name: "Clima" });
}

const retry = (page: Page) => panel(page).getByRole("button", { name: "Tentar de novo" });
const days = (page: Page) =>
  panel(page).getByRole("list", { name: "Previsão de 5 dias" }).getByRole("listitem");

async function forecast(body: OpenMeteoForecast) {
  await setOpenMeteoState({ forecasts: { "-15.79": body } });
}

async function openWeather(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  await expect(panel(page)).toBeInViewport({ ratio: 1 });
  await expect(panel(page).getByText("Carregando…")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
}

async function boxOf(locator: Locator, label: string): Promise<Rect> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${label} sem caixa`);
  return box;
}

function intersects(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width - 0.5 &&
    b.x < a.x + a.width - 0.5 &&
    a.y < b.y + b.height - 0.5 &&
    b.y < a.y + a.height - 0.5
  );
}

async function expectNoScroll(page: Page, label: string) {
  const sizes = await panel(page).evaluate((element) => {
    const root = document.documentElement;
    return {
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      docScrollWidth: root.scrollWidth,
      docClientWidth: root.clientWidth,
      docScrollHeight: root.scrollHeight,
      docClientHeight: root.clientHeight,
    };
  });
  expect(sizes.scrollHeight, `${label}: rolagem interna`).toBeLessThanOrEqual(sizes.clientHeight);
  expect(sizes.scrollWidth, `${label}: rolagem horizontal interna`).toBeLessThanOrEqual(
    sizes.clientWidth,
  );
  expect(sizes.docScrollWidth, `${label}: rolagem horizontal`).toBeLessThanOrEqual(
    sizes.docClientWidth,
  );
  expect(sizes.docScrollHeight, `${label}: rolagem vertical`).toBeLessThanOrEqual(
    sizes.docClientHeight,
  );
}

// CA6 e CA7: toda ação visível com 44 × 44 px, inteira dentro do painel e sem sobreposição com
// o shell ou a mensagem de falha; linhas de 40 px; barras com 64 px.
async function expectControls(page: Page, label: string) {
  const region = await boxOf(panel(page), `${label}: painel`);
  const controls = panel(page).locator("button:visible, a:visible");
  const shell = page.locator(
    'button[aria-label^="Ir para o painel"]:visible, a[aria-label="Configurações"]:visible, button[aria-label="Painel anterior"]:visible, button[aria-label="Próximo painel"]:visible',
  );
  const others: Rect[] = [];
  for (let index = 0; index < (await shell.count()); index++) {
    others.push(await boxOf(shell.nth(index), "shell"));
  }
  const alerts = panel(page).getByRole("alert");
  for (let index = 0; index < (await alerts.count()); index++) {
    const alert = alerts.nth(index);
    others.push(await boxOf(alert, "alerta"));
    expect(
      await alert.evaluate((element) => element.scrollWidth <= element.clientWidth),
      `${label}: o alerta não vaza`,
    ).toBe(true);
  }
  for (let index = 0; index < (await controls.count()); index++) {
    const control = controls.nth(index);
    const name = `${label}: ${await control.textContent()}`;
    const box = await boxOf(control, name);
    expect(box.width, `${name} largura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.height, `${name} altura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.x, `${name} dentro`).toBeGreaterThanOrEqual(region.x - 0.5);
    expect(box.y, `${name} dentro`).toBeGreaterThanOrEqual(region.y - 0.5);
    expect(box.x + box.width, `${name} dentro`).toBeLessThanOrEqual(region.x + region.width + 0.5);
    expect(box.y + box.height, `${name} dentro`).toBeLessThanOrEqual(
      region.y + region.height + 0.5,
    );
    for (const other of others) expect(intersects(box, other), `${name} sobreposto`).toBe(false);
  }
  for (const day of await days(page).all()) {
    expect((await boxOf(day, "dia")).height, `${label}: linha`).toBeGreaterThanOrEqual(40 - 0.01);
  }
  for (const track of await panel(page).getByTestId("weather-track").all()) {
    expect((await boxOf(track, "trilha")).width, `${label}: barra`).toBeGreaterThanOrEqual(
      64 - 0.01,
    );
  }
}

// Cor computada de um token v2 no elemento (resolvida pelo navegador).
async function tokenColor(locator: Locator, token: string) {
  return locator.evaluate((element, name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    element.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetOpenMeteo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetOpenMeteo();
  await closeDb();
});

for (const identity of IDENTITIES) {
  test.describe(`identidade ${identity}`, () => {
    test.beforeEach(async () => {
      await setPreferences({ identity, weatherLocation: BRASILIA });
    });

    for (const viewport of VIEWPORTS) {
      const size = `${viewport.width}×${viewport.height}`;

      test(`composição, alvos e sem rolagem em ${size} (CA1, CA6, CA7)`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await forecast(openMeteoForecast());
        await openWeather(page);
        await expect(days(page)).toHaveCount(5);

        const now = await boxOf(panel(page).getByRole("group", { name: "Agora" }), "agora");
        const forecastBox = await boxOf(panel(page).getByTestId("weather-days"), "previsão");
        const footer = await boxOf(panel(page).getByTestId("weather-footer"), "barra de baixo");
        expect(intersects(now, forecastBox)).toBe(false);
        if (viewport.width > viewport.height) {
          expect(now.x + now.width).toBeLessThanOrEqual(forecastBox.x + 0.5);
        } else {
          expect(now.y + now.height).toBeLessThanOrEqual(forecastBox.y + 0.5);
        }
        expect(
          Math.max(now.y + now.height, forecastBox.y + forecastBox.height),
        ).toBeLessThanOrEqual(footer.y + 0.5);
        await expectNoScroll(page, `${identity} ${size} padrão`);
        await expectControls(page, `${identity} ${size} padrão`);
      });

      test(`piores casos sem rolagem nem colisão em ${size} (CA7)`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await setPreferences({ identity, weatherLocation: { ...BRASILIA, name: LONG_NAME } });

        // (a) local longo, "-12°", dias de -15° a 41° e falha com dado.
        await forecast(extreme());
        await openWeather(page);
        await expect(panel(page).getByText("-12°")).toBeVisible();
        await setOpenMeteoState({ status: 500 });
        await page.clock.fastForward(INTERVAL);
        await expect(panel(page).getByRole("alert")).toHaveText("O Open-Meteo não respondeu.");
        await expect(panel(page).getByRole("status")).toHaveText("Erro ao atualizar");
        await expect(retry(page)).toBeVisible();
        await expectNoScroll(page, `${identity} ${size} (a)`);
        await expectControls(page, `${identity} ${size} (a)`);
        const location = panel(page).getByTestId("weather-location");
        await expect(location).toHaveAttribute("title", LONG_NAME);
        expect(await location.evaluate((element) => getComputedStyle(element).textOverflow)).toBe(
          "ellipsis",
        );
        const temperature = panel(page).getByTestId("weather-temperature");
        const lines = await temperature.evaluate((element) =>
          Math.round(
            element.getBoundingClientRect().height /
              parseFloat(getComputedStyle(element).lineHeight),
          ),
        );
        expect(lines, "-12° numa linha").toBe(1);

        // (b) dois dias com temperatura nula e resposta inesperada.
        await forecast(extreme(true));
        await openWeather(page);
        await expect(panel(page).getByText("--°")).toHaveCount(3);
        await forecast({ current: {} } as unknown as OpenMeteoForecast);
        await page.clock.fastForward(INTERVAL);
        await expect(panel(page).getByRole("alert")).toHaveText(
          "Resposta inesperada do Open-Meteo.",
        );
        await expectNoScroll(page, `${identity} ${size} (b)`);
        await expectControls(page, `${identity} ${size} (b)`);
      });
    }

    test("condição atual, escala comum e números explícitos (CA2, CA3, CA4)", async ({ page }) => {
      await forecast(openMeteoForecast());
      await openWeather(page);

      const now = panel(page).getByRole("group", { name: "Agora" });
      await expect(now.getByText("Brasília")).toBeVisible();
      await expect(now.getByRole("img", { name: "Parcialmente nublado" })).toBeVisible();
      await expect(now.getByTestId("weather-condition")).toHaveText("Parcialmente nublado");
      await expect(now.getByText("mín.")).toBeVisible();
      await expect(now.getByText("↓ 18°")).toBeVisible();
      await expect(now.getByText("máx.")).toBeVisible();
      await expect(now.getByText("↑ 30°")).toBeVisible();

      const temperature = now.getByTestId("weather-temperature");
      await expect(temperature).toHaveText("28°");
      const font = await temperature.evaluate((element) => {
        const style = getComputedStyle(element);
        const others = [...element.closest("section")!.querySelectorAll("*")]
          // O número pode ter partes próprias (as células da `cosmic`): compara só com o resto.
          .filter((node) => !element.contains(node) && node.childNodes.length > 0)
          .filter((node) => [...node.childNodes].some((child) => child.nodeType === 3))
          .map((node) => parseFloat(getComputedStyle(node).fontSize));
        return {
          family: style.fontFamily,
          numeric: style.fontVariantNumeric,
          size: parseFloat(style.fontSize),
          largestOther: Math.max(...others),
        };
      });
      expect(font.family).toContain(DISPLAY[identity]);
      expect(font.numeric).toContain("tabular-nums");
      expect(font.size).toBeGreaterThanOrEqual(56);
      expect(font.size).toBeLessThanOrEqual(112);
      expect(font.size).toBeGreaterThan(font.largestOther);

      // CA4: 5 linhas com mín à esquerda da barra e máx à direita.
      await expect(days(page)).toHaveCount(5);
      await expect(days(page).first()).toHaveText(/^Hoje\s*15.*mínima 18°.*máxima 30°$/);
      await expect(days(page).nth(1)).toContainText("SEX.");
      const first = days(page).first();
      const min = await boxOf(first.getByText("18°", { exact: true }), "mínima");
      const max = await boxOf(first.getByText("30°", { exact: true }), "máxima");
      const firstTrack = await boxOf(first.getByTestId("weather-track"), "trilha");
      expect(min.x + min.width).toBeLessThanOrEqual(firstTrack.x + 0.5);
      expect(firstTrack.x + firstTrack.width).toBeLessThanOrEqual(max.x + 0.5);
      await expect(panel(page).getByTestId("weather-track").first()).toHaveAttribute(
        "aria-hidden",
        "true",
      );

      // CA3: escala de 15° a 31° (com a temperatura atual de 28°), tolerância de 1 px.
      const expected = [
        [18, 30],
        [19, 31],
        [17, 29],
        [16, 27],
        [15, 25],
      ];
      for (const [index, [low, high]] of expected.entries()) {
        const row = days(page).nth(index);
        const track = await boxOf(row.getByTestId("weather-track"), "trilha");
        const segment = await boxOf(row.getByTestId("weather-segment"), "segmento");
        expect(
          Math.abs(segment.x - (track.x + ((low - 15) / 16) * track.width)),
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs(segment.x + segment.width - (track.x + ((high - 15) / 16) * track.width)),
        ).toBeLessThanOrEqual(1);
        const background = await row
          .getByTestId("weather-segment")
          .evaluate((element) => getComputedStyle(element).backgroundColor);
        expect(background).toBe(
          // Na `neobrutal`, o preenchimento é a cor viva do kit (#154, #158).
          await tokenColor(
            row.getByTestId("weather-segment"),
            identity === "neobrutal" ? "--main" : "--v2-accent",
          ),
        );
      }
      await expect(panel(page).getByTestId("weather-marker")).toHaveCount(1);
      const marker = await boxOf(first.getByTestId("weather-marker"), "marcador");
      expect(
        Math.abs(marker.x + marker.width / 2 - (firstTrack.x + (13 / 16) * firstTrack.width)),
      ).toBeLessThanOrEqual(1);
    });

    test("estados, sessão e foco v2 (CA9)", async ({ page, context }) => {
      // 500 sem cache: mensagem e "Tentar de novo", que faz uma busca nova.
      await setOpenMeteoState({ status: 500 });
      await openWeather(page);
      await expect(panel(page).getByRole("alert")).toHaveText("O Open-Meteo não respondeu.");
      const before = (await openMeteoCalls()).length;
      await forecast(openMeteoForecast());
      await retry(page).click();
      await expect(panel(page).getByTestId("weather-temperature")).toHaveText("28°");
      expect((await openMeteoCalls()).length).toBeGreaterThan(before);

      // Com dado: a falha mantém o dado e mostra a ação, com o anel de foco v2.
      await setOpenMeteoState({ status: 500 });
      await page.clock.fastForward(INTERVAL);
      await expect(panel(page).getByRole("status")).toHaveText("Erro ao atualizar");
      await expect(panel(page).getByTestId("weather-temperature")).toHaveText("28°");
      const button = retry(page);
      await button.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      const ring = await button.evaluate((node) => {
        const style = getComputedStyle(node);
        return { width: style.outlineWidth, color: style.outlineColor };
      });
      expect(ring.width).toBe("3px");
      expect(ring.color).toBe(await tokenColor(button, "--v2-focus"));

      // 429: sem ação.
      await setOpenMeteoState({ status: 429 });
      await page.clock.fastForward(INTERVAL);
      await expect(panel(page).getByRole("alert")).toHaveText("Limite do Open-Meteo atingido.");
      await expect(retry(page)).toHaveCount(0);

      // Sessão encerrada: "Entrar" para /login, mantendo o dado.
      await forecast(openMeteoForecast());
      await context.clearCookies();
      await page.clock.fastForward(INTERVAL);
      await expect(panel(page).getByRole("alert")).toHaveText("Sessão encerrada.");
      await expect(panel(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
        "href",
        "/login",
      );
      await expect(panel(page).getByTestId("weather-temperature")).toHaveText("28°");
    });

    test("sem local: bloco v2 com Configurar e sem chamada ao Open-Meteo (CA9)", async ({
      page,
    }) => {
      await setPreferences({ identity });
      await openWeather(page);
      await expect(panel(page).getByText("Local do clima não configurado.")).toBeVisible();
      await expect(panel(page).getByText("Escolha a cidade em Configurações.")).toBeVisible();
      const configure = panel(page).getByRole("link", { name: "Configurar" });
      await expect(configure).toHaveAttribute("href", "/settings");
      await configure.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      expect(await configure.evaluate((node) => getComputedStyle(node).outlineWidth)).toBe("3px");
      await expectControls(page, `${identity} sem local`);
      expect(await openMeteoCalls()).toHaveLength(0);
    });

    test("texto malicioso aparece como texto (CA10)", async ({ page }) => {
      let dialogs = 0;
      page.on("dialog", async (dialog) => {
        dialogs++;
        await dialog.dismiss();
      });
      await setPreferences({
        identity,
        weatherLocation: { ...BRASILIA, name: "<img src=x onerror=alert(1)>" },
      });
      await forecast(openMeteoForecast());
      await openWeather(page);
      await expect(panel(page).getByText("<img src=x onerror=alert(1)>")).toBeVisible();
      await expect(panel(page).locator("img, script")).toHaveCount(0);
      expect(dialogs).toBe(0);
    });

    test("nada se move (CA12)", async ({ page }) => {
      await forecast(openMeteoForecast());
      await openWeather(page);
      const moving = await panel(page).evaluate(
        (root) =>
          [root, ...root.querySelectorAll("*")]
            .map((element) => getComputedStyle(element))
            .filter(
              (style) =>
                style.animationName !== "none" ||
                style.transitionDuration.split(",").some((value) => parseFloat(value) !== 0),
            ).length,
      );
      expect(moving).toBe(0);
    });
  });
}

test("expressão por identidade e mesma árvore de acessibilidade (CA8)", async ({ page }) => {
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    await setPreferences({ identity, weatherLocation: BRASILIA });
    await forecast(openMeteoForecast());
    await openWeather(page);

    const now = panel(page).getByRole("group", { name: "Agora" });
    const forecastModule = panel(page).getByTestId("weather-days");
    const style = (locator: Locator) =>
      locator.evaluate((element) => {
        const computed = getComputedStyle(element);
        return {
          border: computed.borderTopWidth,
          radius: parseFloat(computed.borderTopLeftRadius),
          background: computed.backgroundColor,
          transform: computed.textTransform,
          height: element.getBoundingClientRect().height,
        };
      });
    const nowStyle = await style(now);
    const forecastStyle = await style(forecastModule);
    const segmentStyle = await style(panel(page).getByTestId("weather-segment").first());
    if (identity === "precision") {
      expect(nowStyle.border).toBe("1px");
      expect(nowStyle.background).toBe(await tokenColor(now, "--v2-surface"));
      expect((await style(panel(page).getByTestId("weather-location"))).transform).toBe(
        "uppercase",
      );
    } else if (identity === "ambient") {
      expect(nowStyle.background).toBe("rgba(0, 0, 0, 0)");
      expect(nowStyle.border).toBe("0px");
      expect(forecastStyle.radius).toBe(24);
      expect(segmentStyle.radius).toBeGreaterThanOrEqual(segmentStyle.height / 2);
    } else {
      // Cockpit e as identidades da SPEC-101: o raio do cartão vem do token da identidade.
      const radius = parseFloat(PALETTES[identity].dark["radius-card"]);
      expect(nowStyle.radius).toBe(radius);
      expect(forecastStyle.radius).toBe(radius);
    }
    snapshots.push(await panel(page).ariaSnapshot());
  }
  for (const snapshot of snapshots) expect(snapshot).toBe(snapshots[0]);
});
