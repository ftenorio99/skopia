import { expect, test, type Page, type TestInfo } from "@playwright/test";

// Capturas da tela `login` da SPEC-49 (make screenshots).
test.use({ storageState: { cookies: [], origins: [] } });

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

test("login padrao", async ({ page }, testInfo) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "skopia" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  await shot(page, testInfo, "login", "padrao");
});
