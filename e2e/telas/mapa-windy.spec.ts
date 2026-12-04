import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "../db";
import { resetWindy, setWindyState } from "../windy";

// Capturas da tela `mapa-windy` da SPEC-41 (make screenshots).

const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

async function openWindy(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
  await expect(page.getByRole("region", { name: "Mapa Windy" })).toBeInViewport({ ratio: 1 });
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

test("mapa-windy padrao", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await openWindy(page);
  const iframe = page
    .getByRole("region", { name: "Mapa Windy" })
    .getByTitle("Mapa meteorológico Windy");
  await expect(iframe).toBeVisible();
  await shot(page, testInfo, "mapa-windy", "padrao");
});

test("mapa-windy vazio", async ({ page }, testInfo) => {
  await openWindy(page);
  await expect(
    page.getByRole("region", { name: "Mapa Windy" }).getByText("Local do clima não configurado."),
  ).toBeVisible();
  await shot(page, testInfo, "mapa-windy", "vazio");
});

test("mapa-windy erro", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setWindyState({ hang: true });
  await page.clock.install();

  await openWindy(page);
  await page.clock.fastForward(15_000);
  await expect(
    page
      .getByRole("region", { name: "Mapa Windy" })
      .getByText("O mapa do Windy demorou para responder."),
  ).toBeVisible();
  await shot(page, testInfo, "mapa-windy", "erro");
});
