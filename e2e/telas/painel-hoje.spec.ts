import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "../db";

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await page.clock.setFixedTime(new Date("2026-01-15T10:30:00-03:00"));
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("painel-hoje padrao", async ({ page }, testInfo) => {
  await setPreferences({
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ],
  });
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toBeVisible();
  await shot(page, testInfo, "painel-hoje", "padrao");
});

test("painel-hoje vazio", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport();
  await shot(page, testInfo, "painel-hoje", "vazio");
});
