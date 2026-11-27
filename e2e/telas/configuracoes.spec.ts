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
    weatherLocation: {
      name: "Brasília",
      latitude: -15.79,
      longitude: -47.88,
      timeZone: "America/Sao_Paulo",
    },
    nightMode: { enabled: true, start: "22:00", end: "06:00" },
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ],
  });
  await page.goto("/settings");
  await expect(
    page.getByRole("group", { name: "Relógios (outros fusos)" }).getByLabel("Fuso horário"),
  ).toHaveCount(2);
  await expect(
    page.getByRole("group", { name: "Local do clima" }).getByLabel("Nome do local"),
  ).toHaveValue("Brasília");
  const night = page.getByRole("group", { name: "Modo noturno" });
  await expect(night.getByRole("checkbox", { name: "Ativar modo noturno" })).toBeChecked();
  await expect(night.getByLabel("Início")).toHaveValue("22:00");
  await expect(night.getByLabel("Fim")).toHaveValue("06:00");
  await shot(page, testInfo, "configuracoes", "padrao");
});

test("configuracoes vazio", async ({ page }, testInfo) => {
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Adicionar relógio" })).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Local do clima" }).getByLabel("Nome do local"),
  ).toHaveValue("");
  const night = page.getByRole("group", { name: "Modo noturno" });
  await expect(night.getByRole("checkbox", { name: "Ativar modo noturno" })).not.toBeChecked();
  await expect(night.getByLabel("Início")).toHaveValue("22:00");
  await expect(night.getByLabel("Fim")).toHaveValue("06:00");
  await shot(page, testInfo, "configuracoes", "vazio");
});
