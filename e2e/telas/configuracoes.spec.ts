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
    pomodoroDurations: { focus: 50, shortBreak: 10, longBreak: 30 },
    productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: class FakeNotification {
        static permission: NotificationPermission = "granted";
        static async requestPermission() {
          return "granted" as NotificationPermission;
        }
      },
    });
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
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByLabel("Foco")).toHaveValue("50");
  await expect(productivity.getByLabel("Pausa curta")).toHaveValue("10");
  await expect(productivity.getByLabel("Pausa longa")).toHaveValue("30");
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
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByLabel("Foco")).toHaveValue("25");
  await expect(productivity.getByLabel("Pausa curta")).toHaveValue("5");
  await expect(productivity.getByLabel("Pausa longa")).toHaveValue("15");
  await shot(page, testInfo, "configuracoes", "vazio");
});

test("configuracoes indisponivel", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Notification", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: undefined });
  });
  await page.goto("/settings");
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByText("Vibração indisponível neste navegador.")).toBeVisible();
  await expect(productivity.getByText("Notificações indisponíveis neste navegador")).toBeVisible();
  await shot(page, testInfo, "configuracoes", "indisponivel");
});
