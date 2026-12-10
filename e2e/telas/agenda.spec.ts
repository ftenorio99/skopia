import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { kairoEvent, resetKairo, setKairoState } from "../kairo";

// Capturas do painel Agenda no Cabine v2 (SPEC-69): três identidades, dois temas, paisagem,
// mês de seis semanas, o máximo e os estados de falha.

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-11-26T12:00:00-03:00");
// Agosto de 2026 começa num sábado e tem 6 semanas.
const AUGUST = new Date("2026-08-15T12:00:00-03:00");
const INTERVAL_MS = 5 * 60_000;

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

// O mesmo aparelho deitado: 844 × 390 no celular; 667 × 375 (iPhone 8 deitado) no computador.
async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

function agenda(page: Page) {
  return page.locator('[aria-label="2 de 8: Agenda"]');
}

async function openAgenda(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect(agenda(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetKairo();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await closeDb();
});

async function typicalKairo() {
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
}

const TYPICAL_STATES: [string, StoredPreferences, boolean][] = [
  ["padrao", {}, false],
  ["precision", { identity: "precision" }, false],
  ["ambient", { identity: "ambient" }, false],
  ["tema-claro", { theme: "light" }, false],
  ["tema-claro-precision", { theme: "light", identity: "precision" }, false],
  ["tema-claro-ambient", { theme: "light", identity: "ambient" }, false],
  ["paisagem", {}, true],
  ["paisagem-precision", { identity: "precision" }, true],
  ["paisagem-ambient", { identity: "ambient" }, true],
];

for (const [state, preferences, rotate] of TYPICAL_STATES) {
  test(`agenda ${state}`, async ({ page }, testInfo) => {
    await page.clock.install({ time: NOW });
    if (rotate) await landscape(page, testInfo);
    await setPreferences(preferences);
    await typicalKairo();
    await openAgenda(page);
    await expect(agenda(page).getByText("Alinhamento com equipe")).toBeVisible();
    await shot(page, testInfo, "agenda", state);
  });
}

const LONG_TITLE = "Revisão trimestral do planejamento ".repeat(6);

async function maximumKairo(eventsStatus?: number) {
  await setKairoState({
    eventsStatus,
    events: [
      kairoEvent("a1", { title: "Início do mês", startDate: "2026-08-01", endDate: "2026-08-01" }),
      kairoEvent("a15", {
        title: "Reunião de produto",
        startDate: "2026-08-15",
        endDate: "2026-08-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
      ...Array.from({ length: 9 }, (_, index) =>
        kairoEvent(`m${index}`, {
          title: `${index + 1} ${LONG_TITLE}`.slice(0, 200),
          startDate: "2026-08-31",
          endDate: "2026-08-31",
          startTime: `${String(8 + index).padStart(2, "0")}:00`,
          endTime: `${String(9 + index).padStart(2, "0")}:00`,
        }),
      ),
    ],
  });
}

test("agenda seis-semanas", async ({ page }, testInfo) => {
  await page.clock.install({ time: AUGUST });
  await landscape(page, testInfo);
  await setKairoState({
    events: [
      kairoEvent("a1", { title: "Início do mês", startDate: "2026-08-01", endDate: "2026-08-01" }),
      kairoEvent("a15", {
        title: "Reunião de produto",
        startDate: "2026-08-15",
        endDate: "2026-08-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
      kairoEvent("a31", {
        title: "Fechamento do mês",
        startDate: "2026-08-31",
        endDate: "2026-08-31",
        startTime: "17:00",
        endTime: "18:00",
      }),
    ],
  });
  await openAgenda(page);
  await agenda(page).locator('[data-date="2026-08-31"]').click();
  await expect(agenda(page).getByText("Fechamento do mês")).toBeVisible();
  await shot(page, testInfo, "agenda", "seis-semanas");
});

test("agenda maximo", async ({ page }, testInfo) => {
  await page.clock.install({ time: AUGUST });
  await landscape(page, testInfo);
  await maximumKairo();
  await openAgenda(page);
  await agenda(page).locator('[data-date="2026-08-31"]').click();
  await expect(agenda(page).getByText("1 de 3")).toBeVisible();
  await shot(page, testInfo, "agenda", "maximo");
});

test("agenda erro-com-cache", async ({ page }, testInfo) => {
  await page.clock.install({ time: AUGUST });
  await landscape(page, testInfo);
  await maximumKairo();
  await openAgenda(page);
  await agenda(page).locator('[data-date="2026-08-31"]').click();
  await expect(agenda(page).getByText("1 de 3")).toBeVisible();
  await maximumKairo(502);
  await page.clock.fastForward(INTERVAL_MS);
  await expect(agenda(page).getByText("O kairo não respondeu.")).toBeVisible();
  await shot(page, testInfo, "agenda", "erro-com-cache");
});

test("agenda vazio", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await setKairoState({ events: [] });
  await openAgenda(page);
  await expect(page.getByText("Nenhum evento neste dia.")).toBeVisible();
  await shot(page, testInfo, "agenda", "vazio");
});

test("agenda erro", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await setKairoState({ eventsStatus: 503 });
  await openAgenda(page);
  await expect(agenda(page).getByText("O kairo não respondeu.")).toBeVisible();
  await shot(page, testInfo, "agenda", "erro");
});

test("agenda sessao-expirada", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await typicalKairo();
  await openAgenda(page);
  await expect(agenda(page).getByText("Alinhamento com equipe")).toBeVisible();
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.clock.fastForward(INTERVAL_MS);
  await expect(agenda(page).getByText("Sessão encerrada.")).toBeVisible();
  await shot(page, testInfo, "agenda", "sessao-expirada");
  await page.context().addCookies(cookies);
});
