import { expect, test, type Page, type TestInfo } from "@playwright/test";

import {
  clearPreferences,
  clearProductivity,
  closeDb,
  setPreferences,
  setTimerRow,
  type StoredPreferences,
  type TimerRow,
} from "../db";

// Capturas do painel Produtividade no Cabine v2 (SPEC-68): três identidades, dois temas, as
// contagens rodando, pausadas e concluídas, paisagem, o máximo, as falhas e o aviso global. As
// contagens são gravadas com o `endsAt` relativo ao relógio desta máquina, a mesma do servidor.

const MIN = 60_000;

async function shot(page: Page, testInfo: TestInfo, state: string, screen = "produtividade") {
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

function region(page: Page) {
  return page.getByRole("region", { name: "Produtividade" });
}

function clock(page: Page) {
  return region(page)
    .getByRole("tabpanel")
    .getByText(/^\d{2,3}:\d{2}$/);
}

async function openPanel(page: Page, { waitTabs = true } = {}) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  // O trilho anima por 300 ms: espera o painel inteiro na janela antes da captura.
  await expect(region(page)).toBeInViewport({ ratio: 1 });
  if (waitTabs) await expect(region(page).getByRole("tablist")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function timerTab(page: Page) {
  await region(page)
    .getByRole("tab", { name: /^Timer/ })
    .click();
}

function focus(fields: Partial<TimerRow>): TimerRow {
  return {
    kind: "pomodoro",
    mode: "focus",
    status: "idle",
    durationMs: 25 * MIN,
    completedFocus: 2,
    ...fields,
  };
}

function timer(fields: Partial<TimerRow>): TimerRow {
  return { kind: "timer", status: "idle", durationMs: 10 * MIN, ...fields };
}

const running = (ms: number) => ({ status: "running", endsAt: new Date(Date.now() + ms) });

test.beforeEach(async () => {
  await clearPreferences();
  await clearProductivity();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await closeDb();
});

const TYPICAL_STATES: [string, StoredPreferences][] = [
  ["padrao", {}],
  ["precision", { identity: "precision" }],
  ["ambient", { identity: "ambient" }],
  ["tema-claro", { theme: "light" }],
  ["tema-claro-precision", { theme: "light", identity: "precision" }],
  ["tema-claro-ambient", { theme: "light", identity: "ambient" }],
];

for (const [state, preferences] of TYPICAL_STATES) {
  test(`produtividade ${state}`, async ({ page }, testInfo) => {
    await setPreferences(preferences);
    await setTimerRow(focus({}));
    await openPanel(page);
    await expect(clock(page)).toHaveText("25:00");
    await expect(region(page).getByText("2 sessões")).toBeVisible();
    await shot(page, testInfo, state);
  });
}

const LANDSCAPE_STATES: [string, StoredPreferences][] = [
  ["paisagem", {}],
  ["paisagem-precision", { identity: "precision" }],
  ["paisagem-ambient", { identity: "ambient" }],
];

for (const [state, preferences] of LANDSCAPE_STATES) {
  test(`produtividade ${state}`, async ({ page }, testInfo) => {
    await setPreferences(preferences);
    await setTimerRow(focus(running(12 * MIN + 34_000)));
    await landscape(page, testInfo);
    await openPanel(page);
    await expect(clock(page)).toHaveText(/^12:3\d$/);
    await shot(page, testInfo, state);
  });
}

test("produtividade pomodoro-rodando", async ({ page }, testInfo) => {
  await setTimerRow(focus(running(12 * MIN + 34_000)));
  await openPanel(page);
  await expect(clock(page)).toHaveText(/^12:3\d$/);
  await expect(region(page).getByRole("button", { name: "Pausar" })).toBeVisible();
  await shot(page, testInfo, "pomodoro-rodando");
});

test("produtividade pomodoro-pausado", async ({ page }, testInfo) => {
  await setTimerRow(focus({ status: "paused", remainingMs: 8 * MIN }));
  await openPanel(page);
  await expect(clock(page)).toHaveText("08:00");
  await expect(region(page).getByText("Pausado")).toBeVisible();
  await shot(page, testInfo, "pomodoro-pausado");
});

test("produtividade pomodoro-concluido", async ({ page }, testInfo) => {
  await setTimerRow(
    focus({ status: "running", endsAt: new Date(Date.now() - MIN), completedFocus: 3 }),
  );
  await openPanel(page);
  await expect(region(page).getByText("4 sessões")).toBeVisible();
  await expect(region(page).getByRole("button", { name: "Próxima fase" })).toBeVisible();
  await shot(page, testInfo, "pomodoro-concluido");
});

test("produtividade timer", async ({ page }, testInfo) => {
  await setTimerRow(focus(running(18 * MIN)));
  await setTimerRow(timer({}));
  await openPanel(page);
  await timerTab(page);
  await expect(clock(page)).toHaveText("10:00");
  await expect(region(page).getByRole("tab", { name: /^Pomodoro · \d{2}:\d{2}$/ })).toBeVisible();
  await shot(page, testInfo, "timer");
});

test("produtividade timer-rodando", async ({ page }, testInfo) => {
  await setTimerRow(focus(running(18 * MIN)));
  await setTimerRow(timer(running(3 * MIN)));
  await openPanel(page);
  await timerTab(page);
  await expect(clock(page)).toHaveText(/^0[23]:\d\d$/);
  await expect(region(page).getByRole("tab", { name: /^Pomodoro · \d{2}:\d{2}$/ })).toBeVisible();
  await shot(page, testInfo, "timer-rodando");
});

test("produtividade timer-concluido", async ({ page }, testInfo) => {
  await setTimerRow(timer({ status: "running", endsAt: new Date(Date.now() - 1000) }));
  await openPanel(page);
  await timerTab(page);
  await expect(region(page).getByText("Concluído")).toBeVisible();
  await expect(region(page).getByRole("button", { name: "Dispensar" })).toBeVisible();
  await shot(page, testInfo, "timer-concluido");
});

// Pior caso (a): foco de 180 min parado, o timer rodando na aba de fora, a falha de ação e a
// sessão encerrada.
test("produtividade maximo", async ({ page, context }, testInfo) => {
  await setPreferences({ pomodoroDurations: { focus: 180, shortBreak: 5, longBreak: 15 } });
  await setTimerRow(focus({ durationMs: 180 * MIN }));
  await setTimerRow(timer({ durationMs: 30 * MIN, ...running(30 * MIN - 1000) }));
  await landscape(page, testInfo);
  await openPanel(page);
  await expect(clock(page)).toHaveText("180:00");
  await page.route("**/api/productivity", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500, json: { error: "internal" } })
      : route.continue(),
  );
  await region(page).getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(
    region(page).getByText("Não foi possível salvar a ação. Tente de novo."),
  ).toBeVisible();
  await context.clearCookies();
  await expect(region(page).getByText("Sessão encerrada.")).toBeVisible({ timeout: 15_000 });
  await shot(page, testInfo, "maximo");
});

test("produtividade erro-acao", async ({ page }, testInfo) => {
  await openPanel(page);
  await page.route("**/api/productivity", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500, json: { error: "internal" } })
      : route.continue(),
  );
  await region(page).getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(region(page).getByRole("alert")).toHaveText(
    "Não foi possível salvar a ação. Tente de novo.",
  );
  await shot(page, testInfo, "erro-acao");
});

test("produtividade erro", async ({ page }, testInfo) => {
  await page.route("**/api/productivity", (route) =>
    route.fulfill({ status: 500, json: { error: "internal" } }),
  );
  await openPanel(page, { waitTabs: false });
  await expect(region(page).getByText("Produtividade indisponível.")).toBeVisible();
  await shot(page, testInfo, "erro");
});

test("produtividade sessao-expirada", async ({ page, context }, testInfo) => {
  await setTimerRow(focus({}));
  await openPanel(page);
  await context.clearCookies();
  await expect(region(page).getByText("Sessão encerrada.")).toBeVisible({ timeout: 15_000 });
  await expect(region(page).getByRole("link", { name: "Entrar" })).toBeVisible();
  await shot(page, testInfo, "sessao-expirada");
});

for (const identity of [null, "precision", "ambient"] as const) {
  const suffix = identity ? `-${identity}` : "";

  test(`aviso-produtividade padrao${suffix}`, async ({ page }, testInfo) => {
    await setPreferences({ identity });
    await setTimerRow(focus(running(2_000)));
    await page.goto("/");
    await expect(page.getByText("Pomodoro concluído")).toBeVisible({ timeout: 8_000 });
    await shot(page, testInfo, `padrao${suffix}`, "aviso-produtividade");
  });
}

test("aviso-produtividade simultaneo", async ({ page }, testInfo) => {
  const endsAt = new Date(Date.now() + 2_000);
  await setTimerRow(focus({ status: "running", endsAt }));
  await setTimerRow(timer({ status: "running", endsAt }));
  await page.goto("/");
  await expect(page.getByText("Pomodoro concluído · Timer concluído")).toBeVisible({
    timeout: 8_000,
  });
  await shot(page, testInfo, "simultaneo", "aviso-produtividade");
});
