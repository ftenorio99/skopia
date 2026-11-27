import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { kairoCalls, kairoEvent, kairoTask, resetKairo, setKairoState } from "./kairo";

// Testes de ponta a ponta dos blocos de kairo no painel Hoje (SPEC-13), em 667 x 375 px.

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-01-15T10:30:00-03:00");

function todayRegion(page: Page) {
  return page.getByRole("region", { name: "Hoje" });
}

function eventCard(page: Page) {
  return page.getByRole("region", { name: "Próximo compromisso" });
}

function tasksCard(page: Page) {
  return page.getByRole("region", { name: "Tarefas do dia" });
}

async function expectNoInternalScroll(page: Page) {
  const overflow = await todayRegion(page).evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight);
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await closeDb();
});

test("exibe relógios, próximo compromisso e tarefas do dia sem rolagem em 667 x 375 px, inclusive com 4 relógios e falhas (CA10)", async ({
  page,
}) => {
  await setPreferences({
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ],
  });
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
  await expect(eventCard(page)).toContainText("Reunião de alinhamento");
  await expect(eventCard(page)).toContainText("10:45–11:30");
  await expect(eventCard(page)).toContainText("Em 15 min");

  await expect(tasksCard(page)).toContainText("3 tarefas");
  await expect(tasksCard(page)).toContainText("Pagar fatura");
  await expect(tasksCard(page)).toContainText("Atrasada");
  await expect(tasksCard(page)).toContainText("+2");
  await expectNoInternalScroll(page);

  // Também cabe com 4 relógios secundários e os dois blocos em falha.
  await setPreferences({
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
      { timeZone: "Asia/Tokyo", label: "Tóquio" },
      { timeZone: "America/Sao_Paulo", label: "São Paulo" },
    ],
  });
  await setKairoState({ eventsStatus: 502, tasksStatus: 502 });

  await page.reload();
  await page.clock.fastForward(300_000);
  await expect(eventCard(page)).toContainText("O kairo não respondeu.");
  await expect(tasksCard(page)).toContainText("O kairo não respondeu.");
  await expectNoInternalScroll(page);
});

test("falha de um bloco é isolada do outro e dos relógios, e Tentar de novo refaz só a fonte dele (CA11)", async ({
  page,
}) => {
  await setKairoState({
    eventsStatus: 502,
    tasks: [kairoTask("t1", { title: "Tarefa normal", dueDate: "2026-01-15" })],
  });

  await page.goto("/");

  await expect(eventCard(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
  await expect(tasksCard(page)).toContainText("Tarefa normal");
  await expect(todayRegion(page).locator("time").first()).toHaveText("10:30");

  const callsBeforeRetry = await kairoCalls();
  const taskCallsBefore = callsBeforeRetry.filter((c) => c.path === "/api/v1/tarefas").length;
  const eventCallsBefore = callsBeforeRetry.filter((c) => c.path === "/api/v1/eventos").length;

  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Evento recuperado",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "Tarefa normal", dueDate: "2026-01-15" })],
  });
  await eventCard(page).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(eventCard(page)).toContainText("Evento recuperado");

  const callsAfterEventRetry = await kairoCalls();
  expect(callsAfterEventRetry.filter((c) => c.path === "/api/v1/eventos").length).toBeGreaterThan(
    eventCallsBefore,
  );
  expect(callsAfterEventRetry.filter((c) => c.path === "/api/v1/tarefas").length).toBe(
    taskCallsBefore,
  );

  // Inverso: tarefas em 502 e agenda normal.
  await page.evaluate(() => localStorage.clear());
  await setKairoState({
    tasksStatus: 502,
    events: [
      kairoEvent("e1", {
        title: "Evento normal",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
  });
  await page.reload();

  await expect(tasksCard(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
  await expect(eventCard(page)).toContainText("Evento normal");

  const callsBeforeTaskRetry = await kairoCalls();
  const eventsBefore = callsBeforeTaskRetry.filter((c) => c.path === "/api/v1/eventos").length;
  const tasksBefore = callsBeforeTaskRetry.filter((c) => c.path === "/api/v1/tarefas").length;

  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Evento normal",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "Tarefa recuperada", dueDate: "2026-01-15" })],
  });
  await tasksCard(page).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(tasksCard(page)).toContainText("Tarefa recuperada");

  const callsAfterTaskRetry = await kairoCalls();
  expect(callsAfterTaskRetry.filter((c) => c.path === "/api/v1/tarefas").length).toBeGreaterThan(
    tasksBefore,
  );
  expect(callsAfterTaskRetry.filter((c) => c.path === "/api/v1/eventos").length).toBe(eventsBefore);
});

test("com cache, mantém o dado antigo e mostra falha após recarregar com kairo fora (CA12)", async ({
  page,
}) => {
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Reunião em cache",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "Tarefa em cache", dueDate: "2026-01-15" })],
  });

  await page.goto("/");
  await expect(eventCard(page)).toContainText("Reunião em cache");
  await expect(tasksCard(page)).toContainText("Tarefa em cache");

  await setKairoState({ eventsStatus: 502, tasksStatus: 502 });
  await page.reload();
  await page.clock.fastForward(300_000);

  await expect(eventCard(page)).toContainText("Reunião em cache");
  await expect(eventCard(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
  await expect(tasksCard(page)).toContainText("Tarefa em cache");
  await expect(tasksCard(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
});

test("só busca as fontes do painel Hoje quando ele está visível (CA13)", async ({ page }) => {
  // Começando em Agenda: /api/v1/tarefas não é chamado até navegar para Hoje.
  await setPreferences({
    panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "agenda" },
  });
  await page.goto("/");
  await expect(page.locator('[aria-label="2 de 4: Agenda"]')).toBeInViewport({ ratio: 1 });
  expect((await kairoCalls()).filter((c) => c.path === "/api/v1/tarefas")).toHaveLength(0);

  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(todayRegion(page)).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => (await kairoCalls()).filter((c) => c.path === "/api/v1/tarefas").length)
    .toBeGreaterThan(0);

  // Começando em Tarefas: /api/v1/eventos não é chamado até navegar para Hoje.
  await page.evaluate(() => localStorage.clear());
  await resetKairo();
  await setPreferences({
    panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "tasks" },
  });
  await page.goto("/");
  await expect(page.locator('[aria-label="3 de 4: Tarefas"]')).toBeInViewport({ ratio: 1 });
  expect((await kairoCalls()).filter((c) => c.path === "/api/v1/eventos")).toHaveLength(0);

  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(todayRegion(page)).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => (await kairoCalls()).filter((c) => c.path === "/api/v1/eventos").length)
    .toBeGreaterThan(0);
});

test("títulos com HTML aparecem como texto literal sem criar elemento img (CA14)", async ({
  page,
}) => {
  const payload = "<img src=x onerror=alert(1)>";
  await setKairoState({
    events: [
      kairoEvent("xss-e", {
        title: payload,
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
    tasks: [kairoTask("xss-t", { title: payload, dueDate: "2026-01-15" })],
  });

  await page.goto("/");

  await expect(eventCard(page)).toContainText(payload);
  await expect(tasksCard(page)).toContainText(payload);
  await expect(todayRegion(page).locator("img")).toHaveCount(0);
});

test("limpando cookies com painel aberto, próxima busca mostra Sessão encerrada e mantém dados (CA15)", async ({
  page,
  context,
}) => {
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Evento ativo",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "Tarefa ativa", dueDate: "2026-01-15" })],
  });

  await page.goto("/");
  await expect(eventCard(page)).toContainText("Evento ativo");
  await expect(tasksCard(page)).toContainText("Tarefa ativa");

  await context.clearCookies();
  await page.clock.fastForward(300_000);

  await expect(eventCard(page).getByRole("alert")).toHaveText("Sessão encerrada.");
  await expect(eventCard(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
    "href",
    "/login",
  );
  await expect(eventCard(page)).toContainText("Evento ativo");

  await expect(tasksCard(page).getByRole("alert")).toHaveText("Sessão encerrada.");
  await expect(tasksCard(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
    "href",
    "/login",
  );
  await expect(tasksCard(page)).toContainText("Tarefa ativa");
  await expect(todayRegion(page).locator("time").first()).toHaveText("10:35");
});

test("60 tarefas com título de 200 caracteres exibe 60 tarefas, título truncado e +59 sem rolagem (CA16)", async ({
  page,
}) => {
  const longTitle = "A".repeat(200);
  const tasks = Array.from({ length: 60 }, (_, index) =>
    kairoTask(`t${index}`, {
      title: index === 0 ? longTitle : `Tarefa ${index + 1}`,
      dueDate: index === 0 ? "2026-01-14" : "2026-01-15",
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    }),
  );
  await setKairoState({ tasks });

  await page.goto("/");

  await expect(tasksCard(page)).toContainText("60 tarefas");
  await expect(tasksCard(page)).toContainText(longTitle);
  await expect(tasksCard(page)).toContainText("+59");

  const titleEl = tasksCard(page).locator("p.truncate").first();
  const truncated = await titleEl.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(truncated).toBe(true);
  await expectNoInternalScroll(page);
});
