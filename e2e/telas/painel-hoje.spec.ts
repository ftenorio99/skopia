import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { kairoEvent, kairoTask, resetKairo, setKairoState } from "../kairo";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "../open-meteo";

// Capturas do painel Hoje no Cabine v2 (SPEC-65): três identidades, dois temas, paisagem e os
// estados de falha, com o relógio fixo em 2026-01-15 10:30 (America/Sao_Paulo).

test.use({ timezoneId: "America/Sao_Paulo" });

const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

const TWO_CLOCKS = [
  { timeZone: "America/New_York", label: "Nova York" },
  { timeZone: "Europe/London", label: null },
];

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

async function typicalKairo() {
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
}

async function openTypical(page: Page, preferences: StoredPreferences = {}) {
  await setPreferences({ weatherLocation: BRASILIA, clocks: TWO_CLOCKS, ...preferences });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await typicalKairo();

  await page.goto("/");
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toBeVisible();
  await expect(page.getByText("Em 15 min")).toBeVisible();
  await expect(page.getByText("3 tarefas")).toBeVisible();
  await expect(page.getByRole("region", { name: "Hoje" }).getByText("28°")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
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

const TYPICAL_STATES: [string, StoredPreferences, boolean][] = [
  ["padrao", {}, false],
  ["precision", { identity: "precision" }, false],
  ["ambient", { identity: "ambient" }, false],
  ["tema-claro", { theme: "light" }, false],
  ["tema-claro-precision", { theme: "light", identity: "precision" }, false],
  ["tema-claro-ambient", { theme: "light", identity: "ambient" }, false],
  ["paisagem", {}, true],
  ["paisagem-precision", { identity: "precision" }, true],
  ["paisagem-ambient", { identity: "ambient" }, true], // SPEC-101: as identidades inspiradas no Pencil, nos dois temas e deitado.
  ["relay", { identity: "relay" }, false],
  ["station", { identity: "station" }, false],
  ["groove", { identity: "groove" }, false],
  ["tema-claro-relay", { theme: "light", identity: "relay" }, false],
  ["tema-claro-station", { theme: "light", identity: "station" }, false],
  ["tema-claro-groove", { theme: "light", identity: "groove" }, false],
  ["paisagem-relay", { identity: "relay" }, true],
  ["paisagem-station", { identity: "station" }, true],
  ["paisagem-groove", { identity: "groove" }, true],
  // SPEC-103: a identidade Focus Dock, nos dois temas e deitada.
  ["dock", { identity: "dock" }, false],
  ["tema-claro-dock", { theme: "light", identity: "dock" }, false],
  ["paisagem-dock", { identity: "dock" }, true],
  // SPEC-122: a identidade Evangelion, nos dois temas e deitada.
  ["eva", { identity: "eva" }, false],
  ["tema-claro-eva", { theme: "light", identity: "eva" }, false],
  ["paisagem-eva", { identity: "eva" }, true],
  // #130: a identidade Sci-Fi, nos dois temas e deitada.
  ["scifi", { identity: "scifi" }, false],
  ["tema-claro-scifi", { theme: "light", identity: "scifi" }, false],
  ["paisagem-scifi", { identity: "scifi" }, true],
  ["cosmic", { identity: "cosmic" }, false],
  ["tema-claro-cosmic", { theme: "light", identity: "cosmic" }, false],
  ["paisagem-cosmic", { identity: "cosmic" }, true],
  ["glass", { identity: "glass" }, false],
  ["tema-claro-glass", { theme: "light", identity: "glass" }, false],
  ["paisagem-glass", { identity: "glass" }, true],
  ["neobrutal", { identity: "neobrutal" }, false],
  ["tema-claro-neobrutal", { theme: "light", identity: "neobrutal" }, false],
  ["paisagem-neobrutal", { identity: "neobrutal" }, true],
  ["caderno-grafite", { identity: "sketch" }, false],
  ["caderno-branco", { theme: "light", identity: "sketch" }, false],
  ["caderno-quadro", { identity: "sketch-board" }, false],
  ["paisagem-caderno-quadro", { identity: "sketch-board" }, true],
];

for (const [state, preferences, rotate] of TYPICAL_STATES) {
  test(`painel-hoje ${state}`, async ({ page }, testInfo) => {
    if (rotate) await landscape(page, testInfo);
    await openTypical(page, preferences);
    await shot(page, testInfo, "painel-hoje", state);
  });
}

test("painel-hoje maximo", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({
    weatherLocation: BRASILIA,
    clocks: [
      { timeZone: "America/New_York", label: "N".repeat(30) },
      { timeZone: "Europe/London", label: "L".repeat(30) },
      { timeZone: "Asia/Tokyo", label: "T".repeat(30) },
      { timeZone: "Australia/Sydney", label: "S".repeat(30) },
    ],
  });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Reunião ".repeat(25).trim().slice(0, 200),
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "10:45",
        endTime: "11:30",
      }),
    ],
    tasks: Array.from({ length: 60 }, (_, index) =>
      kairoTask(`t${index}`, {
        title: `Tarefa ${index} `.padEnd(200, "x"),
        dueDate: "2026-01-15",
      }),
    ),
  });

  await page.goto("/");
  await expect(page.getByText("60 tarefas")).toBeVisible();
  await expect(page.getByText("+59")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await shot(page, testInfo, "painel-hoje", "maximo");
});

test("painel-hoje vazio", async ({ page }, testInfo) => {
  await setKairoState({ events: [], tasks: [] });

  await page.goto("/");
  await expect(page.getByText("Sem eventos hoje.")).toBeVisible();
  await expect(page.getByText("Nenhuma tarefa para hoje.")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Hoje" }).getByRole("link", { name: "Configurar" }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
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
  await page.evaluate(() => document.fonts.ready);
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
  await page.evaluate(() => document.fonts.ready);
  await shot(page, testInfo, "painel-hoje", "erro");
});

// "Entrar" aparece quando a sessão do skopia expira com o painel aberto (SPEC-13, CA15).
test("painel-hoje sessao-expirada", async ({ page, context }, testInfo) => {
  await setPreferences({ weatherLocation: BRASILIA, clocks: TWO_CLOCKS });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await typicalKairo();

  await page.goto("/");
  await expect(page.getByText("Em 15 min")).toBeVisible();
  await context.clearCookies();
  await page.clock.fastForward(300_000);
  await expect(
    page.getByRole("region", { name: "Hoje" }).getByRole("link", { name: "Entrar" }),
  ).toHaveCount(2);
  await page.evaluate(() => document.fonts.ready);
  await shot(page, testInfo, "painel-hoje", "sessao-expirada");
});
