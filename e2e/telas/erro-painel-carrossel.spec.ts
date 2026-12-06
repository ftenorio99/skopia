import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb } from "../db";

// Capturas da tela `erro-painel-carrossel` da SPEC-50 (make screenshots).

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-01-15T10:30:00-03:00");

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("erro-painel-carrossel padrao", async ({ page }, testInfo) => {
  await page.goto("/?panel=weather&e2eFailPanel=weather");

  const weatherGroup = page.locator('[aria-label="4 de 7: Clima"]');
  await expect(weatherGroup).toBeInViewport({ ratio: 1 });
  await expect(weatherGroup.getByRole("alert")).toBeVisible();
  await expect(weatherGroup.getByText("Erro ao exibir este painel.")).toBeVisible();
  await expect(weatherGroup.getByRole("button", { name: "Tentar novamente" })).toBeVisible();

  await shot(page, testInfo, "erro-painel-carrossel", "padrao");
});
