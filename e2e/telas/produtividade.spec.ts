import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, clearProductivity, closeDb, setTimerRow, type TimerRow } from "../db";

// Capturas da tela `produtividade` da SPEC-37 (make screenshots). As contagens são gravadas
// com o `endsAt` relativo ao relógio desta máquina, a mesma do servidor.

const MIN = 60_000;

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/produtividade--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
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

test.beforeEach(async () => {
  await clearPreferences();
  await clearProductivity();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await closeDb();
});

test("produtividade padrao", async ({ page }, testInfo) => {
  await setTimerRow(focus({}));
  await openPanel(page);
  await expect(clock(page)).toHaveText("25:00");
  await expect(region(page).getByText("2 sessões")).toBeVisible();
  await shot(page, testInfo, "padrao");
});

test("produtividade pomodoro-rodando", async ({ page }, testInfo) => {
  await setTimerRow(focus({ status: "running", endsAt: new Date(Date.now() + 12 * MIN + 34_000) }));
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
  await setTimerRow(focus({ status: "running", endsAt: new Date(Date.now() + 18 * MIN) }));
  await setTimerRow(timer({}));
  await openPanel(page);
  await region(page)
    .getByRole("tab", { name: /^Timer/ })
    .click();
  await expect(clock(page)).toHaveText("10:00");
  await expect(region(page).getByRole("tab", { name: /^Pomodoro · \d{2}:\d{2}$/ })).toBeVisible();
  await shot(page, testInfo, "timer");
});

test("produtividade timer-rodando", async ({ page }, testInfo) => {
  await setTimerRow(timer({ status: "running", endsAt: new Date(Date.now() + 3 * MIN) }));
  await openPanel(page);
  await region(page)
    .getByRole("tab", { name: /^Timer/ })
    .click();
  await expect(clock(page)).toHaveText(/^0[23]:\d\d$/);
  await shot(page, testInfo, "timer-rodando");
});

test("produtividade timer-concluido", async ({ page }, testInfo) => {
  await setTimerRow(timer({ status: "running", endsAt: new Date(Date.now() - 1000) }));
  await openPanel(page);
  await region(page)
    .getByRole("tab", { name: /^Timer/ })
    .click();
  await expect(region(page).getByText("Concluído")).toBeVisible();
  await expect(region(page).getByRole("button", { name: "Dispensar" })).toBeVisible();
  await shot(page, testInfo, "timer-concluido");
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

test("aviso-produtividade padrao", async ({ page }, testInfo) => {
  await setTimerRow(focus({ status: "running", endsAt: new Date(Date.now() + 2_000) }));
  await page.goto("/");
  await expect(page.getByText("Pomodoro concluído")).toBeVisible({ timeout: 8_000 });
  await page.screenshot({
    path: `screenshots/aviso-produtividade--padrao--${testInfo.project.name}.png`,
    fullPage: true,
  });
});

test("aviso-produtividade simultaneo", async ({ page }, testInfo) => {
  const endsAt = new Date(Date.now() + 2_000);
  await setTimerRow(focus({ status: "running", endsAt }));
  await setTimerRow(timer({ status: "running", endsAt }));
  await page.goto("/");
  await expect(page.getByText("Pomodoro concluído · Timer concluído")).toBeVisible({
    timeout: 8_000,
  });
  await page.screenshot({
    path: `screenshots/aviso-produtividade--simultaneo--${testInfo.project.name}.png`,
    fullPage: true,
  });
});
