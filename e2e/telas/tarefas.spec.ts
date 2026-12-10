import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { kairoList, kairoTask, resetKairo, setKairoState, type KairoState } from "../kairo";

// Capturas do painel Tarefas no Cabine v2 (SPEC-70): três identidades, dois temas, paisagem,
// o estado armado da conclusão, as concluídas, o máximo, o vazio e os estados de falha.

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-11-26T12:00:00-03:00");
const INTERVAL_MS = 60_000;
const LONG_TITLE = "Revisar o contrato de prestação de serviços ".repeat(6);

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/tarefas--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

// O mesmo aparelho deitado: 844 × 390 no celular; 667 × 375 (iPhone 8 deitado) no computador.
async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

function tasks(page: Page) {
  return page.locator('[aria-label="3 de 8: Tarefas"]');
}

async function openTasks(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
  await expect(tasks(page)).toBeInViewport({ ratio: 1 });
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

// 2 atrasadas, 2 de hoje, 3 futuras, 2 sem data e 5 concluídas, em duas listas.
const TYPICAL: KairoState = {
  lists: [kairoList("home", "Casa"), kairoList("work", "Trabalho")],
  tasks: [
    kairoTask("a1", {
      title: "Pagar o boleto do condomínio",
      dueDate: "2026-11-20",
      dueTime: "09:00",
      listId: "home",
    }),
    kairoTask("a2", { title: "Enviar o relatório mensal", dueDate: "2026-11-25", listId: "work" }),
    kairoTask("h1", {
      title: "Ligar para o banco",
      dueDate: "2026-11-26",
      dueTime: "14:00",
      listId: "work",
    }),
    kairoTask("h2", {
      title: "Comprar ingredientes do jantar",
      dueDate: "2026-11-26",
      listId: "home",
    }),
    kairoTask("f1", { title: "Renovar o seguro do carro", dueDate: "2026-11-28" }),
    kairoTask("f2", { title: "Revisar o orçamento", dueDate: "2026-12-05", listId: "home" }),
    kairoTask("f3", { title: "Planejar as férias", dueDate: "2027-01-05" }),
    kairoTask("s1", {
      title: "Trocar a lâmpada",
      listId: "home",
      createdAt: "2026-11-02T12:00:00Z",
    }),
    kairoTask("s2", { title: "Ler o livro", createdAt: "2026-11-03T12:00:00Z" }),
    ...["Comprar pão", "Lavar o carro", "Regar as plantas", "Pagar a luz", "Marcar o dentista"].map(
      (title, index) =>
        kairoTask(`c${index}`, {
          title,
          listId: index % 2 ? "home" : "work",
          completedAt: `2026-11-2${5 - index}T12:00:00Z`,
        }),
    ),
  ],
};

const maximum = (extra: Partial<KairoState> = {}): KairoState => ({
  lists: [kairoList("home", "Casa")],
  tasks: [
    ...Array.from({ length: 9 }, (_, index) =>
      kairoTask(`m${index}`, {
        title: `${index + 1} ${LONG_TITLE}`.slice(0, 200),
        dueDate: "2026-11-20",
        dueTime: "09:00",
        listId: "home",
        createdAt: new Date(Date.UTC(2026, 10, 1, 0, index)).toISOString(),
      }),
    ),
    ...Array.from({ length: 60 }, (_, index) =>
      kairoTask(`d${index}`, {
        title: `Concluída ${index + 1}`,
        completedAt: new Date(Date.UTC(2026, 10, 25, 12, 0, -index)).toISOString(),
      }),
    ),
  ],
  ...extra,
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
  ["paisagem-ambient", { identity: "ambient" }, true],
];

for (const [state, preferences, rotate] of TYPICAL_STATES) {
  test(`tarefas ${state}`, async ({ page }, testInfo) => {
    await page.clock.install({ time: NOW });
    if (rotate) await landscape(page, testInfo);
    await setPreferences(preferences);
    await setKairoState(TYPICAL);
    await openTasks(page);
    await expect(tasks(page).getByText("Pagar o boleto do condomínio")).toBeVisible();
    await shot(page, testInfo, state);
  });
}

test("tarefas confirmando", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await landscape(page, testInfo);
  await setKairoState(TYPICAL);
  await openTasks(page);
  await tasks(page).getByRole("button", { name: "Concluir" }).first().click();
  await expect(tasks(page).getByRole("button", { name: "Confirmar" })).toBeVisible();
  await shot(page, testInfo, "confirmando");
});

test("tarefas concluidas", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await landscape(page, testInfo);
  await setKairoState(TYPICAL);
  await openTasks(page);
  await tasks(page)
    .getByRole("button", { name: /^Concluídas/ })
    .click();
  await expect(tasks(page).getByText("Comprar pão")).toBeVisible();
  await shot(page, testInfo, "concluidas");
});

test("tarefas maximo", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await landscape(page, testInfo);
  await setKairoState(maximum());
  await openTasks(page);
  await expect(tasks(page).getByText("1 de 3")).toBeVisible();
  await shot(page, testInfo, "maximo");
});

test("tarefas vazio", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await landscape(page, testInfo);
  await setKairoState({ tasks: [] });
  await openTasks(page);
  await expect(tasks(page).getByText("Nenhuma tarefa próxima.")).toBeVisible();
  await shot(page, testInfo, "vazio");
});

test("tarefas erro-conclusao", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await landscape(page, testInfo);
  await setKairoState(maximum({ completeStatus: 403 }));
  await openTasks(page);
  const button = tasks(page).getByRole("listitem").first().getByRole("button");
  await button.click();
  await button.click();
  await expect(tasks(page).getByRole("alert")).toBeVisible();
  await shot(page, testInfo, "erro-conclusao");
});

test("tarefas erro", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await setKairoState({ tasksStatus: 503 });
  await openTasks(page);
  await expect(tasks(page).getByText("O kairo não respondeu.")).toBeVisible();
  await shot(page, testInfo, "erro");
});

test("tarefas erro-com-cache", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await landscape(page, testInfo);
  await setKairoState(maximum());
  await openTasks(page);
  await expect(tasks(page).getByText("1 de 3")).toBeVisible();
  await setKairoState(maximum({ tasksStatus: 503 }));
  await page.clock.fastForward(INTERVAL_MS);
  await expect(tasks(page).getByText("O kairo não respondeu.")).toBeVisible();
  await shot(page, testInfo, "erro-com-cache");
});

test("tarefas sessao-expirada", async ({ page }, testInfo) => {
  await page.clock.install({ time: NOW });
  await setKairoState(TYPICAL);
  await openTasks(page);
  await expect(tasks(page).getByText("Pagar o boleto do condomínio")).toBeVisible();
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.clock.fastForward(INTERVAL_MS);
  await expect(tasks(page).getByText("Sessão encerrada.")).toBeVisible();
  await shot(page, testInfo, "sessao-expirada");
  await page.context().addCookies(cookies);
});
