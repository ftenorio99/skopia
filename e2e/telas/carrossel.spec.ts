import { expect, test, type Page, type TestInfo } from "@playwright/test";

import {
  clearPreferences,
  clearProductivity,
  closeDb,
  setPreferences,
  setTimerRow,
  type StoredPreferences,
} from "../db";
import { kairoEvent, kairoTask, resetKairo, setKairoState } from "../kairo";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "../open-meteo";

// Capturas da tela `carrossel` da SPEC-64 (make screenshots): o shell Cabine v2 com o painel
// Hoje, nas três identidades, nos dois temas, deitado e com os avisos globais.

test.use({ timezoneId: "America/Sao_Paulo" });

const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/carrossel--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

// O mesmo aparelho deitado: 844 × 390 no celular; 667 × 375 (iPhone 8 deitado) no computador.
async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

async function openToday(page: Page, preferences: StoredPreferences = {}) {
  await setPreferences({ weatherLocation: BRASILIA, ...preferences });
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
    ],
    tasks: [
      kairoTask("t1", { title: "Enviar relatório", dueDate: "2026-01-15", dueTime: "14:00" }),
      kairoTask("t2", { title: "Revisar PR", dueDate: "2026-01-15" }),
    ],
  });
  await page.goto("/");
  await expect(page.getByTestId("shell-brand")).toHaveText("skopia · Hoje");
  await expect(page.getByRole("region", { name: "Hoje" }).getByText("28°")).toBeVisible();
  await expect(page.getByText("Em 15 min")).toBeVisible();
}

test.beforeEach(async () => {
  await clearPreferences();
  await clearProductivity();
  await resetKairo();
  await resetOpenMeteo();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await resetKairo();
  await resetOpenMeteo();
  await closeDb();
});

test.describe("com o relógio fixo", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date("2026-01-15T10:30:00-03:00") });
  });

  const states: [string, StoredPreferences, boolean][] = [
    ["padrao", {}, false],
    ["precision", { identity: "precision" }, false],
    ["ambient", { identity: "ambient" }, false],
    ["tema-claro", { theme: "light" }, false],
    ["paisagem", {}, true],
    ["paisagem-precision", { identity: "precision" }, true],
    ["paisagem-ambient", { identity: "ambient" }, true],
  ];
  for (const [state, preferences, rotate] of states) {
    test(`carrossel ${state}`, async ({ page }, testInfo) => {
      if (rotate) await landscape(page, testInfo);
      await openToday(page, preferences);
      await shot(page, testInfo, state);
    });
  }
});

// Sem relógio falso: a conclusão do pomodoro é medida pelo relógio desta máquina, o mesmo do
// servidor (como em e2e/telas/produtividade.spec.ts).
test("carrossel avisos", async ({ page }, testInfo) => {
  await setTimerRow({
    kind: "pomodoro",
    mode: "focus",
    status: "running",
    durationMs: 25 * 60_000,
    endsAt: new Date(Date.now() + 2_000),
  });
  await setPreferences({ theme: "sepia", weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await page.goto("/");
  await expect(page.getByRole("alert").filter({ hasText: "A preferência" })).toBeVisible();
  await expect(page.getByText("Pomodoro concluído")).toBeVisible({ timeout: 8_000 });
  await shot(page, testInfo, "avisos");
});
