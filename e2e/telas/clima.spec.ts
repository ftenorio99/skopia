import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "../db";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "../open-meteo";

// Capturas da tela `clima` da SPEC-24 (make screenshots).

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-01-15T10:30:00-03:00");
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

async function openWeather(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  // O trilho anima por 300 ms: espera o painel inteiro na janela antes da captura.
  await expect(page.getByRole("region", { name: "Clima" })).toBeInViewport({ ratio: 1 });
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

test("clima padrao", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await openWeather(page);
  await expect(page.getByRole("region", { name: "Clima" }).getByText("28°")).toBeVisible();
  await shot(page, testInfo, "clima", "padrao");
});

test("clima vazio", async ({ page }, testInfo) => {
  await openWeather(page);
  await expect(
    page.getByRole("region", { name: "Clima" }).getByText("Local do clima não configurado."),
  ).toBeVisible();
  await shot(page, testInfo, "clima", "vazio");
});

test("clima erro", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });

  await openWeather(page);
  await expect(page.getByText("O Open-Meteo não respondeu.")).toBeVisible();
  await shot(page, testInfo, "clima", "erro");
});

test("clima erro-com-dado", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await openWeather(page);
  const panel = page.getByRole("region", { name: "Clima" });
  await expect(panel.getByText("28°")).toBeVisible();

  await setOpenMeteoState({ status: 500 });
  await page.clock.fastForward("16:00");
  await expect(panel.getByText("Erro ao atualizar")).toBeVisible();
  await shot(page, testInfo, "clima", "erro-com-dado");
});
