import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, clearSpotify, closeDb } from "../db";
import { resetFakeSpotify, setFakeSpotifyState } from "../spotify";

// Capturas da tela `spotify` da SPEC-39 (`make screenshots`).

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/spotify--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

function region(page: Page) {
  return page.getByRole("region", { name: "Spotify" });
}

async function openPanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(region(page)).toBeInViewport({ ratio: 1 });
}

test.beforeEach(async () => {
  await clearPreferences();
  await clearSpotify();
  await resetFakeSpotify();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearSpotify();
  await closeDb();
});

test("desconectado", async ({ page }, testInfo) => {
  await openPanel(page);
  await expect(region(page).getByRole("link", { name: "Conectar Spotify" })).toBeVisible();
  await shot(page, testInfo, "desconectado");
});

test("padrao", async ({ page }, testInfo) => {
  await openPanel(page);
  await region(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(region(page).getByText("Midnight City")).toBeVisible();
  await shot(page, testInfo, "padrao");
});

test("vazio", async ({ page }, testInfo) => {
  await openPanel(page);
  await region(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await setFakeSpotifyState({ playerStatus: 204 });
  await page.reload();
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(region(page).getByRole("link", { name: "Abrir Spotify" })).toBeVisible();
  await shot(page, testInfo, "vazio");
});

test("erro", async ({ page }, testInfo) => {
  await openPanel(page);
  await region(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await setFakeSpotifyState({ playerStatus: 502 });
  await page.reload();
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(region(page).getByText("Spotify temporariamente indisponível.")).toBeVisible();
  await shot(page, testInfo, "erro");
});
