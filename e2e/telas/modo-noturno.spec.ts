import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "../open-meteo";

// Capturas da tela `modo-noturno` no Cabine v2 (SPEC-72, antes SPEC-25): três identidades, tema
// claro (continua preto), paisagem, sem local, erro, desatualizado e o pior caso.

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-01-15T22:30:00-03:00");
// Pior caso: 2 h depois cai na data mais longa ("segunda-feira, 22 de fevereiro").
const NOW_BEFORE_LONGEST = new Date("2027-02-21T22:30:00-03:00");
const NIGHT_ON = { enabled: true, start: "22:00", end: "06:00" };
const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/modo-noturno--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

function region(page: Page) {
  return page.getByRole("region", { name: "Modo noturno" });
}

async function openNight(page: Page, now = NOW) {
  await page.clock.install({ time: now });
  await page.goto("/");
  await expect(region(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetOpenMeteo();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetOpenMeteo();
  await closeDb();
});

const TYPICAL_STATES: [string, Partial<StoredPreferences>, boolean][] = [
  ["padrao", {}, false],
  ["precision", { identity: "precision" }, false],
  ["ambient", { identity: "ambient" }, false],
  ["tema-claro", { theme: "light" }, false],
  ["paisagem", {}, true],
  ["paisagem-precision", { identity: "precision" }, true],
  ["paisagem-ambient", { identity: "ambient" }, true], // SPEC-101: a escada noturna das identidades inspiradas no Pencil.
  ["paisagem-relay", { identity: "relay" }, true],
  ["paisagem-station", { identity: "station" }, true],
  ["paisagem-groove", { identity: "groove" }, true],
  ["paisagem-dock", { identity: "dock" }, true], // SPEC-103
  ["paisagem-eva", { identity: "eva" }, true], // SPEC-122
  ["paisagem-scifi", { identity: "scifi" }, true], // #130
  ["paisagem-cosmic", { identity: "cosmic" }, true], // #138
  ["paisagem-glass", { identity: "glass" }, true], // #140
  ["paisagem-neobrutal", { identity: "neobrutal" }, true], // #154
  ["paisagem-caderno", { identity: "sketch" }, true], // #164
  ["paisagem-caderno-quadro", { identity: "sketch-board" }, true], // #164
];

for (const [state, preferences, rotate] of TYPICAL_STATES) {
  test(`modo-noturno ${state}`, async ({ page }, testInfo) => {
    if (rotate) await landscape(page, testInfo);
    await setPreferences({ ...preferences, nightMode: NIGHT_ON, weatherLocation: BRASILIA });
    await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
    await openNight(page);
    await expect(region(page).getByText("28°")).toBeVisible();
    await expect(region(page).getByText(/Atualizado às/)).toBeVisible();
    await shot(page, testInfo, state);
  });
}

test("modo-noturno sem-local", async ({ page }, testInfo) => {
  await setPreferences({ nightMode: NIGHT_ON });
  await openNight(page);
  await expect(region(page).getByText("Local do clima não configurado.")).toBeVisible();
  await shot(page, testInfo, "sem-local");
});

test("modo-noturno erro", async ({ page }, testInfo) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });
  await openNight(page);
  await expect(region(page).getByText("Clima indisponível.")).toBeVisible();
  await shot(page, testInfo, "erro");
});

test("modo-noturno desatualizado", async ({ page }, testInfo) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await openNight(page);
  await expect(region(page).getByText("28°")).toBeVisible();
  await setOpenMeteoState({ status: 500 });
  // O relógio avança 2 h, além da idade de 1 h da política noturna.
  await page.clock.fastForward(2 * 60 * 60_000);
  await expect(region(page).getByText("Desatualizado · 22:30")).toBeVisible();
  await shot(page, testInfo, "desatualizado");
});

test("modo-noturno maximo", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await openNight(page, NOW_BEFORE_LONGEST);
  await expect(region(page).getByText("28°")).toBeVisible();
  await setOpenMeteoState({ status: 500 });
  await page.clock.fastForward(2 * 60 * 60_000);
  await expect(region(page).getByText("segunda-feira, 22 de fevereiro")).toBeVisible();
  await expect(region(page).getByText(/Desatualizado/)).toBeVisible();
  await shot(page, testInfo, "maximo");
});
