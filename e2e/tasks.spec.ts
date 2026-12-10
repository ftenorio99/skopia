import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import {
  KAIRO_TOKEN,
  kairoCalls,
  kairoList,
  kairoTask,
  resetKairo,
  setKairoState,
  type KairoState,
} from "./kairo";

// Testes de ponta a ponta do painel Tarefas (SPEC-15), logados, em 667 x 375 px com toque,
// contra o kairo falso e com o relógio do navegador fixado no começo.

const NOW = new Date("2026-11-26T12:00:00-03:00");
const INTERVAL_MS = 60_000;

const SAMPLE: KairoState = {
  lists: [kairoList("home", "Casa")],
  tasks: [
    kairoTask("futura", { title: "Renovar o seguro", dueDate: "2026-11-28" }),
    kairoTask("hoje", { title: "Ligar para o banco", dueDate: "2026-11-26", dueTime: "14:30" }),
    kairoTask("atrasada", { title: "Pagar o boleto", dueDate: "2026-11-20" }),
    kairoTask("avulsa-casa", {
      title: "Trocar a lâmpada",
      listId: "home",
      createdAt: "2026-11-02T12:00:00Z",
    }),
    kairoTask("avulsa", { title: "Ler o livro", createdAt: "2026-11-03T12:00:00Z" }),
    kairoTask("feita-1", { title: "Comprar pão", completedAt: "2026-11-25T12:00:00Z" }),
    kairoTask("feita-2", { title: "Lavar o carro", completedAt: "2026-11-24T12:00:00Z" }),
    kairoTask("feita-3", { title: "Regar as plantas", completedAt: "2026-11-23T12:00:00Z" }),
  ],
};

const upcomingTasks = (total: number) =>
  Array.from({ length: total }, (_, index) =>
    kairoTask(`p${index}`, {
      title: `Tarefa ${index + 1} com um título longo o bastante para não caber numa linha só`,
      dueDate: "2026-11-20",
      dueTime: "09:00",
      listId: "home",
      createdAt: new Date(Date.UTC(2026, 10, 1, 0, index)).toISOString(),
    }),
  );

function tasksPanel(page: Page) {
  return page.locator('[aria-label="3 de 8: Tarefas"]');
}

async function openTasks(page: Page) {
  await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
  await expect(tasksPanel(page)).toBeInViewport({ ratio: 1 });
}

const filter = (page: Page, name: string) =>
  tasksPanel(page).getByRole("button", { name: new RegExp(`^${name}`) });

const items = (page: Page) => tasksPanel(page).getByRole("listitem");

// Título e detalhe de cada item, na ordem da tela.
function rows(page: Page) {
  return items(page).evaluateAll((elements) =>
    elements.map((element) => Array.from(element.querySelectorAll("p"), (p) => p.textContent)),
  );
}

const status = (page: Page) => tasksPanel(page).getByRole("status");
const alert = (page: Page) => tasksPanel(page).getByRole("alert");
const retry = (page: Page) => tasksPanel(page).getByRole("button", { name: "Tentar de novo" });

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await resetKairo();
  await closeDb();
});

test("mostra os filtros, os contadores e as tarefas do kairo (CA15)", async ({ page }) => {
  await setKairoState(SAMPLE);
  await page.goto("/");
  await openTasks(page);

  await expect(filter(page, "Próximas")).toHaveText(/^Próximas\s3$/);
  await expect(filter(page, "Sem data")).toHaveText(/^Sem data\s2$/);
  await expect(filter(page, "Concluídas")).toHaveText(/^Concluídas\s3$/);
  await expect(filter(page, "Próximas")).toHaveAttribute("aria-pressed", "true");
  expect(await rows(page)).toEqual([
    ["Pagar o boleto", "Atrasada · 20/11"],
    ["Ligar para o banco", "Hoje · 14:30"],
    ["Renovar o seguro", "28/11"],
  ]);

  await filter(page, "Sem data").tap();
  await expect(items(page)).toHaveCount(2);
  expect(await rows(page)).toEqual([
    ["Trocar a lâmpada", "Casa"],
    ["Ler o livro", ""],
  ]);

  await filter(page, "Concluídas").tap();
  await expect(items(page)).toHaveCount(3);
  expect(await rows(page)).toEqual([
    ["Comprar pão", "Concluída 25/11"],
    ["Lavar o carro", "Concluída 24/11"],
    ["Regar as plantas", "Concluída 23/11"],
  ]);
});

type Box = { x: number; y: number; width: number; height: number };

function intersects(a: Box, b: Box) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function box(locator: Locator) {
  const bounds = await locator.boundingBox();
  expect(bounds).not.toBeNull();
  return bounds!;
}

// Com mouse, para as setas da tela entrarem na conferência (SPEC-64).
test.describe("com mouse", () => {
  test.use({ hasTouch: false });

  test("cabe em 667 x 375 px, sem rolagem e sem cobrir o carrossel (CA16)", async ({ page }) => {
    const tasks = upcomingTasks(9);
    await setKairoState({ tasks, lists: [kairoList("home", "Casa")] });
    await page.goto("/");
    await openTasks(page);
    await expect(items(page)).toHaveCount(4);

    await setKairoState({ tasks, tasksStatus: 503 });
    await page.clock.fastForward(INTERVAL_MS);
    await expect(alert(page)).toHaveText("O kairo não respondeu.");
    await expect(tasksPanel(page).getByText("1 de 3")).toBeVisible();

    const root = tasksPanel(page).locator(":scope > div");
    const sizes = await root.evaluate((element) => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    expect(sizes.scrollHeight).toBe(sizes.clientHeight);
    expect(sizes.scrollWidth).toBe(sizes.clientWidth);

    const footer = tasksPanel(page).getByTestId("tasks-footer");
    const content = [
      ...(await tasksPanel(page)
        .getByRole("group", { name: "Filtros de tarefas" })
        .getByRole("button")
        .all()),
      ...(await items(page).all()),
      footer,
      // O que está dentro da barra também, para nada vazar dela.
      footer.getByRole("button", { name: "Página anterior" }),
      footer.getByRole("button", { name: "Próxima página" }),
      status(page),
      alert(page),
      retry(page),
    ];
    const controls = [
      page.getByRole("button", { name: "Painel anterior" }),
      page.getByRole("button", { name: "Próximo painel" }),
      ...(await page.getByRole("button", { name: /^Ir para o painel/ }).all()),
      page.getByRole("link", { name: "Configurações", exact: true }),
    ];
    expect(content).toHaveLength(13);
    expect(controls).toHaveLength(11);

    for (const element of content) {
      const bounds = await box(element);
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(667);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(375);
      for (const control of controls) {
        expect(intersects(bounds, await box(control))).toBe(false);
      }
    }
    for (const item of await items(page).all()) {
      expect((await box(item)).height).toBeGreaterThanOrEqual(48);
    }
  });
});

test.describe("em retrato, 390 px de largura", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a mensagem e a ação da falha ficam inteiras na tela", async ({ page }) => {
    const tasks = upcomingTasks(9);
    await setKairoState({ tasks });
    await page.goto("/");
    await openTasks(page);
    await expect(items(page)).toHaveCount(4);

    // A mensagem mais comprida, junto da paginação e do botão.
    await setKairoState({ tasks, tasksStatus: 404 });
    await page.clock.fastForward(INTERVAL_MS);
    await expect(alert(page)).toHaveText("Resposta inesperada do kairo.");

    const sizes = await tasksPanel(page)
      .locator(":scope > div")
      .evaluate((element) => ({
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
      }));
    expect(sizes.scrollWidth).toBe(sizes.clientWidth);
    expect(sizes.scrollHeight).toBe(sizes.clientHeight);

    // A mensagem não pode ficar espremida a ponto de o texto vazar.
    expect(
      await alert(page).evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
    // Na viewport estreita, o shell não tem setas (SPEC-64).
    const controls = [
      ...(await page.getByRole("button", { name: /^Ir para o painel/ }).all()),
      page.getByRole("link", { name: "Configurações", exact: true }),
    ];
    for (const element of [status(page), alert(page), retry(page)]) {
      const bounds = await box(element);
      expect(bounds.width).toBeGreaterThan(0);
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);
      for (const control of controls) {
        expect(intersects(bounds, await box(control))).toBe(false);
      }
    }
  });
});

test("só busca no kairo com o painel Tarefas na tela (CA17)", async ({ page }) => {
  await setPreferences({
    panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "agenda" },
  });
  await setKairoState(SAMPLE);
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator('[aria-label="2 de 8: Agenda"]')).toBeInViewport();
  await page.clock.fastForward(INTERVAL_MS * 3);
  expect(
    (await kairoCalls()).filter(
      (call) => call.path === "/api/v1/tarefas" || call.path === "/api/v1/listas",
    ),
  ).toEqual([]);

  await openTasks(page);
  await expect(items(page)).toHaveCount(3);

  const calls = (await kairoCalls()).filter(
    (call) => call.path === "/api/v1/tarefas" || call.path === "/api/v1/listas",
  );
  expect(calls.map((call) => `${call.method} ${call.path}`).sort()).toEqual([
    "GET /api/v1/listas",
    "GET /api/v1/tarefas",
  ]);
  for (const call of calls) expect(call.authorization).toBe(`Bearer ${KAIRO_TOKEN}`);
});

test("depois de recarregar, mostra a lista do cache com o kairo fora (CA18)", async ({ page }) => {
  await setKairoState(SAMPLE);
  await page.goto("/");
  await openTasks(page);
  await expect(items(page)).toHaveCount(3);

  await setKairoState({ ...SAMPLE, tasksStatus: 503 });
  await page.reload();
  await openTasks(page);
  // O dado do cache é recente: a próxima busca só vem com o intervalo vencido.
  await page.clock.fastForward(INTERVAL_MS);

  await expect(status(page)).toHaveText("Erro ao atualizar");
  await expect(alert(page)).toHaveText("O kairo não respondeu.");
  await expect(items(page)).toHaveCount(3);
  await expect(items(page).first()).toContainText("Pagar o boleto");
});

test("mostra o token recusado e se recupera com Tentar de novo (CA19)", async ({ page }) => {
  await setKairoState({ ...SAMPLE, tasksStatus: 401 });
  await page.goto("/");
  await openTasks(page);

  await expect(status(page)).toHaveText("Sem autorização");
  await expect(alert(page)).toHaveText("Token do kairo recusado.");

  await setKairoState(SAMPLE);
  await retry(page).tap();

  await expect(items(page)).toHaveCount(3);
  await expect(alert(page)).toHaveCount(0);
});

test("sem sessão, a rota responde 401 sem chamar o kairo (CA20a)", async ({ baseURL }) => {
  // `fetch` do Node: sem os cookies da sessão salva.
  const response = await fetch(`${baseURL}/api/tasks`);

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ error: "unauthorized" });
  expect(await kairoCalls()).toEqual([]);
});

test("com a sessão perdida, pede login e mantém a lista (CA20b)", async ({ page, context }) => {
  await setKairoState(SAMPLE);
  await page.goto("/");
  await openTasks(page);
  await expect(items(page)).toHaveCount(3);

  await context.clearCookies();
  await page.clock.fastForward(INTERVAL_MS);

  await expect(status(page)).toHaveText("Sem autorização");
  await expect(alert(page)).toHaveText("Sessão encerrada.");
  await expect(tasksPanel(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
    "href",
    "/login",
  );
  await expect(items(page)).toHaveCount(3);
});

test("um título com HTML aparece como texto (CA21)", async ({ page }) => {
  const title = '<img src=x onerror="window.__xss=1">';
  await setKairoState({ tasks: [kairoTask("xss", { title, dueDate: "2026-11-26" })] });
  await page.goto("/");
  await openTasks(page);

  await expect(items(page).getByText(title, { exact: true })).toBeVisible();
  await expect(tasksPanel(page).locator("img")).toHaveCount(0);
  expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined();
});

test("no limite do kairo, avisa sem botão e mantém a lista (CA22a)", async ({ page }) => {
  await setKairoState(SAMPLE);
  await page.goto("/");
  await openTasks(page);
  await expect(items(page)).toHaveCount(3);

  await setKairoState({ ...SAMPLE, tasksStatus: 429 });
  await page.clock.fastForward(INTERVAL_MS);

  await expect(alert(page)).toHaveText("Limite do kairo atingido.");
  await expect(retry(page)).toHaveCount(0);
  await expect(items(page)).toHaveCount(3);
});

test("com 60 concluídas, mostra 50+ em 13 páginas (CA22b)", async ({ page }) => {
  const tasks = Array.from({ length: 60 }, (_, index) =>
    kairoTask(`c${index}`, {
      completedAt: new Date(Date.UTC(2026, 10, 20, 0, index)).toISOString(),
    }),
  );
  await setKairoState({ tasks });
  await page.goto("/");
  await openTasks(page);

  await expect(filter(page, "Concluídas")).toHaveText(/^Concluídas\s50\+$/);
  await filter(page, "Concluídas").tap();
  await expect(tasksPanel(page).getByText("1 de 13")).toBeVisible();

  const next = tasksPanel(page).getByRole("button", { name: "Próxima página" });
  for (let pageNumber = 2; pageNumber <= 13; pageNumber++) {
    await next.tap();
  }

  await expect(tasksPanel(page).getByText("13 de 13")).toBeVisible();
  await expect(next).toBeDisabled();
  await expect(items(page)).toHaveCount(2);
  // As 10 mais antigas ficaram de fora: a última da lista é a 11ª.
  await expect(items(page).last()).toContainText("c10");
});
