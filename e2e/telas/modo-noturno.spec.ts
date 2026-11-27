import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "../db";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "../open-meteo";

// Capturas da tela `modo-noturno` da SPEC-25 (make screenshots).

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-01-15T22:30:00-03:00");
const NIGHT_ON = { enabled: true, start: "22:00", end: "06:00" };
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

async function openNight(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Modo noturno" })).toBeVisible();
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

test("modo-noturno padrao", async ({ page }, testInfo) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await openNight(page);
  const region = page.getByRole("region", { name: "Modo noturno" });
  await expect(region.getByText("28°")).toBeVisible();
  await expect(region.getByText(/Atualizado às/)).toBeVisible();
  await shot(page, testInfo, "modo-noturno", "padrao");
});

test("modo-noturno sem-local", async ({ page }, testInfo) => {
  await setPreferences({ nightMode: NIGHT_ON });

  await openNight(page);
  await expect(
    page.getByRole("region", { name: "Modo noturno" }).getByText("Local do clima não configurado."),
  ).toBeVisible();
  await shot(page, testInfo, "modo-noturno", "sem-local");
});

test("modo-noturno erro", async ({ page }, testInfo) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });

  await openNight(page);
  await expect(
    page.getByRole("region", { name: "Modo noturno" }).getByText("Clima indisponível."),
  ).toBeVisible();
  await shot(page, testInfo, "modo-noturno", "erro");
});

test("modo-noturno desatualizado", async ({ page }, testInfo) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await openNight(page);
  const region = page.getByRole("region", { name: "Modo noturno" });
  await expect(region.getByText("28°")).toBeVisible();

  await setOpenMeteoState({ status: 500 });
  // O relógio avança 2 h, além da idade de 1 h da política noturna, como o roteiro da spec.
  await page.clock.fastForward(2 * 60 * 60_000);
  await expect(region.getByText("Desatualizado · 22:30")).toBeVisible();
  await shot(page, testInfo, "modo-noturno", "desatualizado");
});
