import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb } from "../db";
import { kairoEvent, resetKairo, setKairoState } from "../kairo";

const NOW = new Date("2026-11-26T12:00:00-03:00");

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

async function openAgenda(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect(page.locator('[aria-label="2 de 3: Agenda"]')).toBeInViewport({ ratio: 1 });
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await resetKairo();
  await closeDb();
});

test("agenda padrao", async ({ page }, testInfo) => {
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Planejamento semanal",
        allDay: true,
        startDate: "2026-11-26",
        endDate: "2026-11-26",
        startTime: null,
        endTime: null,
      }),
      kairoEvent("e2", {
        title: "Alinhamento com equipe",
        startDate: "2026-11-26",
        endDate: "2026-11-26",
        startTime: "14:00",
        endTime: "15:00",
      }),
      kairoEvent("e3", {
        title: "Conferência de produto",
        startDate: "2026-11-28",
        endDate: "2026-11-30",
        startTime: "09:00",
        endTime: "18:00",
      }),
      kairoEvent("e4", {
        title: "Consulta médica",
        startDate: "2026-11-12",
        endDate: "2026-11-12",
        startTime: "10:30",
        endTime: "11:30",
      }),
    ],
  });

  await openAgenda(page);
  await expect(
    page.locator('[aria-label="2 de 3: Agenda"]').getByText("Alinhamento com equipe"),
  ).toBeVisible();
  await shot(page, testInfo, "agenda", "padrao");
});

test("agenda vazio", async ({ page }, testInfo) => {
  await setKairoState({ events: [] });

  await openAgenda(page);
  await expect(page.getByText("Nenhum evento neste dia.")).toBeVisible();
  await shot(page, testInfo, "agenda", "vazio");
});

test("agenda erro", async ({ page }, testInfo) => {
  await setKairoState({ eventsStatus: 503 });

  await openAgenda(page);
  await expect(
    page.locator('[aria-label="2 de 3: Agenda"]').getByText("O kairo não respondeu."),
  ).toBeVisible();
  await shot(page, testInfo, "agenda", "erro");
});
