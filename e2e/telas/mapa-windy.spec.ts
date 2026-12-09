import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { resetWindy, setWindyState } from "../windy";

// Capturas do painel Mapa Windy no Cabine v2 (SPEC-71): três identidades, dois temas, paisagem,
// carregando, demora, máximo e vazio (make screenshots).

const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
// Nome no limite de 40 caracteres.
const LONG_NAME = "Vila Bela da Santíssima Trindade (MT) BR";
const TIMEOUT_MESSAGE = "O mapa do Windy demorou para responder.";

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/mapa-windy--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

// O mesmo aparelho deitado: 844 × 390 no celular; 667 × 375 (iPhone 8 deitado) no computador.
async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

function windy(page: Page) {
  return page.getByRole("region", { name: "Mapa Windy" });
}

async function openWindy(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
  // O trilho anima: espera o painel inteiro na janela antes da captura.
  await expect(windy(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
}

// Mapa carregado: o Windy falso respondeu e o "Carregando…" saiu.
async function openLoaded(page: Page) {
  await openWindy(page);
  await expect(
    windy(page).frameLocator('iframe[title="Mapa meteorológico Windy"]').getByText("Windy Fake"),
  ).toBeVisible();
  await expect(windy(page).getByRole("status")).toHaveCount(0);
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetWindy();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetWindy();
  await closeDb();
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
  ["paisagem-ambient", { identity: "ambient" }, true],
];

for (const [state, preferences, rotate] of TYPICAL_STATES) {
  test(`mapa-windy ${state}`, async ({ page }, testInfo) => {
    if (rotate) await landscape(page, testInfo);
    await setPreferences({ ...preferences, weatherLocation: BRASILIA });
    await openLoaded(page);
    await shot(page, testInfo, state);
  });
}

test("mapa-windy carregando", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setWindyState({ hang: true });
  await page.clock.install();
  await openWindy(page);
  await expect(windy(page).getByRole("status")).toHaveText("Carregando mapa do Windy…");
  await shot(page, testInfo, "carregando");
});

test("mapa-windy erro", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setWindyState({ hang: true });
  await page.clock.install();
  await openWindy(page);
  await page.clock.fastForward(15_000);
  await expect(windy(page).getByRole("alert")).toHaveText(TIMEOUT_MESSAGE);
  await shot(page, testInfo, "erro");
});

test("mapa-windy maximo", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ weatherLocation: { ...BRASILIA, name: LONG_NAME } });
  await setWindyState({ hang: true });
  await page.clock.install();
  await openWindy(page);
  await page.clock.fastForward(15_000);
  await expect(windy(page).getByRole("alert")).toHaveText(TIMEOUT_MESSAGE);
  await shot(page, testInfo, "maximo");
});

test("mapa-windy vazio", async ({ page }, testInfo) => {
  await openWindy(page);
  await expect(windy(page).getByText("Local do clima não configurado.")).toBeVisible();
  await shot(page, testInfo, "vazio");
});
