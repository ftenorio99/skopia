import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "../db";

// Capturas da tela `cabine-v2` da SPEC-63 (make screenshots).

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

async function openSpecimen(page: Page) {
  await page.goto("/cabine-v2");
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(14);
  await page.evaluate(() => document.fonts.ready);
}

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("cabine-v2 padrao", async ({ page }, testInfo) => {
  await openSpecimen(page);
  await shot(page, testInfo, "cabine-v2", "padrao");
});

test("cabine-v2 cor-de-acao", async ({ page }, testInfo) => {
  await setPreferences({ accent: "blue" });
  await openSpecimen(page);
  await shot(page, testInfo, "cabine-v2", "cor-de-acao");
});

test("cabine-v2 tema-claro", async ({ page }, testInfo) => {
  await setPreferences({ theme: "light" });
  await openSpecimen(page);
  await shot(page, testInfo, "cabine-v2", "tema-claro");
});
