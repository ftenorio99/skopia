import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "../db";
import { kairoEvent, kairoTask, resetKairo, setKairoState } from "../kairo";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "../open-meteo";

test.use({ timezoneId: "America/Sao_Paulo" });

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

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await page.clock.install({ time: new Date("2026-01-15T10:30:00-03:00") });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await closeDb();
});

test("painel-hoje padrao", async ({ page }, testInfo) => {
  await setPreferences({
    weatherLocation: BRASILIA,
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ],
  });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Reunião de alinhamento",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "10:45",
        endTime: "11:30",
      }),
      kairoEvent("e2", {
        title: "Dia inteiro",
        allDay: true,
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: null,
        endTime: null,
      }),
    ],
    tasks: [
      kairoTask("t1", { title: "Pagar fatura", dueDate: "2026-01-14" }),
      kairoTask("t2", { title: "Enviar relatório", dueDate: "2026-01-15", dueTime: "14:00" }),
      kairoTask("t3", { title: "Revisar PR", dueDate: "2026-01-15" }),
    ],
  });

  await page.goto("/");
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toBeVisible();
  await expect(page.getByText("Em 15 min")).toBeVisible();
  await expect(page.getByText("3 tarefas")).toBeVisible();
  await expect(page.getByRole("region", { name: "Hoje" }).getByText("28°")).toBeVisible();
  await shot(page, testInfo, "painel-hoje", "padrao");
});

test("painel-hoje vazio", async ({ page }, testInfo) => {
  await setKairoState({ events: [], tasks: [] });

  await page.goto("/");
  await expect(page.getByText("Sem eventos hoje.")).toBeVisible();
  await expect(page.getByText("Nenhuma tarefa para hoje.")).toBeVisible();
  await shot(page, testInfo, "painel-hoje", "vazio");
});

test("painel-hoje agenda-encerrada", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Café com equipe",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "08:00",
        endTime: "09:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "Fechar planilha", dueDate: "2026-01-15" })],
  });

  await page.goto("/");
  await expect(page.getByText("Agenda encerrada por hoje.")).toBeVisible();
  await expect(page.getByText("1 tarefa")).toBeVisible();
  await shot(page, testInfo, "painel-hoje", "agenda-encerrada");
});

test("painel-hoje erro", async ({ page }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });
  await setKairoState({ eventsStatus: 502, tasksStatus: 502 });

  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "Hoje" }).getByText("O kairo não respondeu."),
  ).toHaveCount(2);
  await expect(page.getByText("Clima indisponível.")).toBeVisible();
  await shot(page, testInfo, "painel-hoje", "erro");
});
