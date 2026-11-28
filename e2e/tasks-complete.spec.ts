import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, closeDb } from "./db";
import {
  KAIRO_TOKEN,
  KAIRO_URL,
  kairoCalls,
  kairoList,
  kairoTask,
  resetKairo,
  setKairoState,
  type KairoState,
} from "./kairo";

// Testes de ponta a ponta de concluir e criar tarefa no painel Tarefas (SPEC-16): logados,
// em 667 x 375 px com toque, contra o kairo falso e com o relógio do navegador fixado.

const NOW = new Date("2026-11-26T12:00:00-03:00");

const BASE: KairoState = {
  lists: [kairoList("home", "Casa")],
  tasks: [
    kairoTask("futura", { title: "Renovar o seguro", dueDate: "2026-11-28" }),
    kairoTask("avulsa", { title: "Ler o livro", createdAt: "2026-11-03T12:00:00Z" }),
  ],
};

function tasksPanel(page: Page) {
  return page.locator('[aria-label="3 de 5: Tarefas"]');
}

async function openTasks(page: Page) {
  await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
  await expect(tasksPanel(page)).toBeInViewport({ ratio: 1 });
}

const items = (page: Page) => tasksPanel(page).getByRole("listitem");
const row = (page: Page, title: string) => items(page).filter({ hasText: title });
const alert = (page: Page) => tasksPanel(page).getByRole("alert");

// Botão de concluir da tarefa com esse título: "Concluir", depois "Confirmar".
const completeButton = (page: Page, title: string) =>
  row(page, title).getByRole("button", { name: /^(Concluir|Confirmar|Concluindo…)$/ });

// Confere quantos POST o kairo falso recebeu e devolve os registros.
async function expectPosts(count: number) {
  const posts = (await kairoCalls()).filter((call) => call.method === "POST");
  expect(posts).toHaveLength(count);
  return posts;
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

test("concluir em dois toques chama o kairo uma vez com a data e some da lista (CA13)", async ({
  page,
}) => {
  await setKairoState(BASE);
  await page.goto("/");
  await openTasks(page);
  await expect(row(page, "Renovar o seguro")).toHaveCount(1);

  // Marca para o navegador que a página não recarrega: a conclusão tem que vir pela fonte.
  await page.evaluate(() => {
    (window as unknown as { marker: number }).marker = 1;
  });

  await completeButton(page, "Renovar o seguro").tap();
  await expect(completeButton(page, "Renovar o seguro")).toHaveText("Confirmar");
  await expectPosts(0);

  await completeButton(page, "Renovar o seguro").tap();
  await expect(row(page, "Renovar o seguro")).toHaveCount(0);

  const posts = await expectPosts(1);
  expect(posts[0].path).toBe("/api/v1/tarefas/futura/concluir");
  expect(posts[0].query).toBe("?vencimento=2026-11-28");
  expect(posts[0].authorization).toBe(`Bearer ${KAIRO_TOKEN}`);
  expect(await page.evaluate(() => (window as unknown as { marker: number }).marker)).toBe(1);
});

test("mostra o link para criar tarefa numa aba nova (CA14)", async ({ page }) => {
  await setKairoState(BASE);
  await page.goto("/");
  await openTasks(page);

  const link = tasksPanel(page).getByRole("link", { name: "Nova tarefa no kairo" });
  await expect(link).toHaveAttribute("href", `${KAIRO_URL}/tarefas`);
  await expect(link).toHaveAttribute("target", "_blank");
});

test("um duplo clique em Confirmar gera um único POST (CA15)", async ({ page }) => {
  await setKairoState(BASE);
  await page.goto("/");
  await openTasks(page);

  await completeButton(page, "Renovar o seguro").tap();
  await completeButton(page, "Renovar o seguro").dblclick();

  await expect(row(page, "Renovar o seguro")).toHaveCount(0);
  await expectPosts(1);
});

test("sem sessão, a conclusão não chega ao kairo (CA16)", async ({ page, context }) => {
  await setKairoState(BASE);
  await page.goto("/");
  await openTasks(page);

  await completeButton(page, "Renovar o seguro").tap();
  await expect(completeButton(page, "Renovar o seguro")).toHaveText("Confirmar");

  await context.clearCookies();
  await completeButton(page, "Renovar o seguro").tap();

  await expect
    .poll(async () => (await alert(page).count()) > 0 || page.url().includes("/login"))
    .toBe(true);
  await expectPosts(0);
});

test("com 429 mostra o tempo de espera e mantém a tarefa na lista (CA17)", async ({ page }) => {
  await setKairoState({ ...BASE, completeStatus: 429, completeRetryAfter: "30" });
  await page.goto("/");
  await openTasks(page);

  await completeButton(page, "Renovar o seguro").tap();
  await completeButton(page, "Renovar o seguro").tap();

  await expect(alert(page)).toHaveText("Limite de chamadas do kairo. Tente de novo em 30 s.");
  await expect(row(page, "Renovar o seguro")).toHaveCount(1);
  await expect(completeButton(page, "Renovar o seguro")).toHaveText("Concluir");
});

test("com 403 mostra a mensagem de permissão e a lista segue visível (CA17)", async ({ page }) => {
  await setKairoState({ ...BASE, completeStatus: 403 });
  await page.goto("/");
  await openTasks(page);

  await completeButton(page, "Renovar o seguro").tap();
  await completeButton(page, "Renovar o seguro").tap();

  await expect(alert(page)).toHaveText(
    "O token do kairo não tem a permissão “leitura e conclusão”.",
  );
  await expect(items(page)).toHaveCount(1);
});

test("com 404 avisa que a tarefa mudou e atualiza a lista (CA18)", async ({ page }) => {
  await setKairoState({ ...BASE, completeStatus: 404 });
  await page.goto("/");
  await openTasks(page);
  const getsBefore = (await kairoCalls()).filter(
    (call) => call.method === "GET" && call.path === "/api/v1/tarefas",
  ).length;

  await completeButton(page, "Renovar o seguro").tap();
  await completeButton(page, "Renovar o seguro").tap();

  await expect(alert(page)).toHaveText("Esta tarefa mudou no kairo. A lista foi atualizada.");
  await expect
    .poll(async () => {
      const calls = await kairoCalls();
      return calls.filter((call) => call.method === "GET" && call.path === "/api/v1/tarefas")
        .length;
    })
    .toBeGreaterThan(getsBefore);
});
