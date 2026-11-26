import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "../db";

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("configuracoes padrao", async ({ page }, testInfo) => {
  await setPreferences({
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ],
  });
  await page.goto("/settings");
  await expect(page.getByLabel("Fuso horário")).toHaveCount(2);
  await shot(page, testInfo, "configuracoes", "padrao");
});

test("configuracoes vazio", async ({ page }, testInfo) => {
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Adicionar relógio" })).toBeVisible();
  await shot(page, testInfo, "configuracoes", "vazio");
});
