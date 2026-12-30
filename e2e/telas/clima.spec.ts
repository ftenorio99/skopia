import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "../open-meteo";

// Capturas do painel Clima no Cabine v2 (SPEC-67): três identidades, dois temas, paisagem, os
// ícones, o máximo, os nulos, o vazio e os estados de falha.

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-01-15T10:30:00-03:00");
// Intervalo de atualização do clima: depois dele, a busca seguinte acontece.
const INTERVAL = "16:00";
const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
// Nome no limite de 40 caracteres.
const LONG_NAME = "Vila Bela da Santíssima Trindade (MT) BR";

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/clima--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

// O mesmo aparelho deitado: 844 × 390 no celular; 667 × 375 (iPhone 8 deitado) no computador.
async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

function weather(page: Page) {
  return page.getByRole("region", { name: "Clima" });
}

async function openWeather(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  // O trilho anima por 300 ms: espera o painel inteiro na janela antes da captura.
  await expect(weather(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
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

// Pior caso (a) sem a falha: local longo, "-12°" e dias de -15° a 41°.
const extreme = () =>
  openMeteoForecast({
    currentTemperature: -12,
    currentCode: 71,
    days: [
      { date: "2026-01-15", code: 71, min: -15, max: -5 },
      { date: "2026-01-16", code: 3, min: -8, max: 4 },
      { date: "2026-01-17", code: 2, min: 2, max: 18 },
      { date: "2026-01-18", code: 0, min: 20, max: 35 },
      { date: "2026-01-19", code: 95, min: 28, max: 41 },
    ],
  });

const TYPICAL_STATES: [string, StoredPreferences, boolean][] = [
  ["padrao", {}, false],
  ["precision", { identity: "precision" }, false],
  ["ambient", { identity: "ambient" }, false],
  ["tema-claro", { theme: "light" }, false],
  ["tema-claro-precision", { theme: "light", identity: "precision" }, false],
  ["tema-claro-ambient", { theme: "light", identity: "ambient" }, false],
  ["paisagem", {}, true],
  ["paisagem-precision", { identity: "precision" }, true],
  ["paisagem-ambient", { identity: "ambient" }, true], // SPEC-101: as identidades inspiradas no Pencil, nos dois temas e deitado.
  ["relay", { identity: "relay" }, false],
  ["station", { identity: "station" }, false],
  ["groove", { identity: "groove" }, false],
  ["tema-claro-relay", { theme: "light", identity: "relay" }, false],
  ["tema-claro-station", { theme: "light", identity: "station" }, false],
  ["tema-claro-groove", { theme: "light", identity: "groove" }, false],
  ["paisagem-relay", { identity: "relay" }, true],
  ["paisagem-station", { identity: "station" }, true],
  ["paisagem-groove", { identity: "groove" }, true],
  // SPEC-103: a identidade Focus Dock, nos dois temas e deitada.
  ["dock", { identity: "dock" }, false],
  ["tema-claro-dock", { theme: "light", identity: "dock" }, false],
  ["paisagem-dock", { identity: "dock" }, true],
  // SPEC-122: a identidade Evangelion, nos dois temas e deitada.
  ["eva", { identity: "eva" }, false],
  ["tema-claro-eva", { theme: "light", identity: "eva" }, false],
  ["paisagem-eva", { identity: "eva" }, true],
  // #130: a identidade Sci-Fi, nos dois temas e deitada.
  ["scifi", { identity: "scifi" }, false],
  ["tema-claro-scifi", { theme: "light", identity: "scifi" }, false],
  ["paisagem-scifi", { identity: "scifi" }, true],
  ["cosmic", { identity: "cosmic" }, false],
  ["tema-claro-cosmic", { theme: "light", identity: "cosmic" }, false],
  ["paisagem-cosmic", { identity: "cosmic" }, true],
  ["glass", { identity: "glass" }, false],
  ["tema-claro-glass", { theme: "light", identity: "glass" }, false],
  ["paisagem-glass", { identity: "glass" }, true],
  ["neobrutal", { identity: "neobrutal" }, false],
  ["tema-claro-neobrutal", { theme: "light", identity: "neobrutal" }, false],
  ["paisagem-neobrutal", { identity: "neobrutal" }, true],
  ["caderno-grafite", { identity: "sketch" }, false],
  ["caderno-branco", { theme: "light", identity: "sketch" }, false],
  ["caderno-quadro", { identity: "sketch-board" }, false],
  ["paisagem-caderno-quadro", { identity: "sketch-board" }, true],
];

for (const [state, preferences, rotate] of TYPICAL_STATES) {
  test(`clima ${state}`, async ({ page }, testInfo) => {
    if (rotate) await landscape(page, testInfo);
    await setPreferences({ ...preferences, weatherLocation: BRASILIA });
    await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
    await openWeather(page);
    await expect(weather(page).getByText("28°")).toBeVisible();
    await shot(page, testInfo, state);
  });
}

test("clima icones", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({
    forecasts: {
      "-15.79": openMeteoForecast({
        currentCode: 45,
        days: [
          { date: "2026-01-15", code: 45, min: 18, max: 30 },
          { date: "2026-01-16", code: 73, min: 19, max: 31 },
          { date: "2026-01-17", code: 199, min: 17, max: 29 },
          { date: "2026-01-18", code: 0, min: 16, max: 27 },
          { date: "2026-01-19", code: 63, min: 15, max: 25 },
        ],
      }),
    },
  });
  await openWeather(page);
  await expect(weather(page).getByText("Neblina").first()).toBeVisible();
  await shot(page, testInfo, "icones");
});

test("clima maximo", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ weatherLocation: { ...BRASILIA, name: LONG_NAME } });
  await setOpenMeteoState({ forecasts: { "-15.79": extreme() } });
  await openWeather(page);
  await expect(weather(page).getByText("-12°")).toBeVisible();
  await shot(page, testInfo, "maximo");
});

test("clima nulos", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({
    forecasts: {
      "-15.79": openMeteoForecast({
        days: [
          { date: "2026-01-15", code: 2, min: 18, max: 30 },
          { date: "2026-01-16", code: 0, min: null, max: 31 },
          { date: "2026-01-17", code: 3, min: 17, max: 29 },
          { date: "2026-01-18", code: null, min: null, max: null },
          { date: "2026-01-19", code: 95, min: 15, max: 25 },
        ],
      }),
    },
  });
  await openWeather(page);
  await expect(weather(page).getByText("--°").first()).toBeVisible();
  await shot(page, testInfo, "nulos");
});

test("clima vazio", async ({ page }, testInfo) => {
  await openWeather(page);
  await expect(weather(page).getByText("Local do clima não configurado.")).toBeVisible();
  await shot(page, testInfo, "vazio");
});

test("clima erro", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });
  await openWeather(page);
  await expect(weather(page).getByText("O Open-Meteo não respondeu.")).toBeVisible();
  await shot(page, testInfo, "erro");
});

test("clima erro-com-cache", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ weatherLocation: { ...BRASILIA, name: LONG_NAME } });
  await setOpenMeteoState({ forecasts: { "-15.79": extreme() } });
  await openWeather(page);
  await expect(weather(page).getByText("-12°")).toBeVisible();
  await setOpenMeteoState({ status: 500 });
  await page.clock.fastForward(INTERVAL);
  await expect(weather(page).getByText("Erro ao atualizar")).toBeVisible();
  await shot(page, testInfo, "erro-com-cache");
});

test("clima limite", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await openWeather(page);
  await expect(weather(page).getByText("28°")).toBeVisible();
  await setOpenMeteoState({ status: 429 });
  await page.clock.fastForward(INTERVAL);
  await expect(weather(page).getByText("Limite do Open-Meteo atingido.")).toBeVisible();
  await shot(page, testInfo, "limite");
});

test("clima sessao-expirada", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await openWeather(page);
  await expect(weather(page).getByText("28°")).toBeVisible();
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.clock.fastForward(INTERVAL);
  await expect(weather(page).getByText("Sessão encerrada.")).toBeVisible();
  await shot(page, testInfo, "sessao-expirada");
  await page.context().addCookies(cookies);
});
