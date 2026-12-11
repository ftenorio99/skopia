import { expect, test, type Page } from "@playwright/test";

import { ATTENTION_REPOS, typicalAttention } from "./attention";
import { clearPreferences, clearProductivity, closeDb, setPreferences, setTimerRow } from "./db";
import { githubCalls, resetGitHub, setGitHubState } from "./github";
import { kairoEvent, kairoTask, resetKairo, setKairoState } from "./kairo";

// Selos do trilho da Cabine v3 (SPEC-93, CA4 e CA5), com os fakes do kairo e do GitHub. O
// trilho só lê o que as fontes já têm: nunca dispara busca.

const NOW = new Date("2026-11-26T12:00:00-03:00");

function item(page: Page, title: string) {
  return page.locator(`[data-testid="nav-rail"] button[aria-label^="Ir para o painel ${title}"]`);
}

function badge(page: Page, title: string) {
  return item(page, title).getByTestId("rail-badge");
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetKairo();
  await resetGitHub();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await resetKairo();
  await resetGitHub();
  await closeDb();
});

test("Tarefas e Agenda ganham selo com atrasadas e compromisso em até 30 min (CA4)", async ({
  page,
}) => {
  await setKairoState({
    tasks: [
      kairoTask("a1", { title: "Pagar o boleto", dueDate: "2026-11-20" }),
      kairoTask("a2", { title: "Enviar o relatório", dueDate: "2026-11-25" }),
      kairoTask("h1", { title: "Ligar para o banco", dueDate: "2026-11-26" }),
    ],
    events: [kairoEvent("e1", { title: "Reunião", startTime: "12:20", endTime: "13:00" })],
  });
  await page.clock.install({ time: NOW });
  await page.goto("/");

  // O painel Hoje busca tarefas e agenda; o trilho lê os mesmos retratos.
  await expect(item(page, "Tarefas")).toHaveAccessibleName("Ir para o painel Tarefas, 2 atrasadas");
  await expect(badge(page, "Tarefas")).toHaveAttribute("data-kind", "overdue");
  await expect(badge(page, "Tarefas")).toHaveAttribute("aria-hidden", "true");
  await expect(item(page, "Agenda")).toHaveAccessibleName(
    "Ir para o painel Agenda, compromisso em 20 min",
  );
  await expect(badge(page, "Agenda")).toHaveAttribute("data-kind", "soon");
  await expect(badge(page, "Hoje")).toHaveCount(0);
  await expect(badge(page, "Clima")).toHaveCount(0);
});

test("sem selo quando a fonte falha (CA4)", async ({ page }) => {
  await setKairoState({
    tasks: [kairoTask("a1", { dueDate: "2026-11-20" })],
    tasksStatus: 500,
    eventsStatus: 500,
  });
  await page.clock.install({ time: NOW });
  await page.goto("/");
  await expect(page.locator('[aria-label="1 de 8: Hoje"]')).toBeInViewport({ ratio: 1 });
  await page.clock.fastForward(5_000);
  await expect(item(page, "Tarefas")).toHaveAccessibleName("Ir para o painel Tarefas");
  await expect(page.getByTestId("rail-badge")).toHaveCount(0);
});

test("o trilho não busca a Atenção fora da tela; depois de aberta, o selo mostra a contagem (CA4, CA5)", async ({
  page,
}) => {
  await setGitHubState(typicalAttention());
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await page.goto("/");
  await expect(page.locator('[aria-label="1 de 8: Hoje"]')).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(3_000);
  expect(await githubCalls()).toEqual([]);
  await expect(badge(page, "Atenção")).toHaveCount(0);

  await item(page, "Atenção").click();
  await expect.poll(async () => (await githubCalls()).length).toBeGreaterThan(0);
  await expect(item(page, "Atenção")).toHaveAccessibleName(
    "Ir para o painel Atenção, 7 pedem você",
  );
  await expect(badge(page, "Atenção")).toHaveText("7");

  // De volta ao Hoje, o selo continua e o número de buscas ao GitHub não muda.
  await item(page, "Hoje").click();
  const calls = (await githubCalls()).length;
  await page.waitForTimeout(3_000);
  expect((await githubCalls()).length).toBe(calls);
  await expect(badge(page, "Atenção")).toHaveText("7");
});

test("a Produtividade ganha o anel com o pomodoro rodando (CA4)", async ({ page }) => {
  await setTimerRow({
    kind: "pomodoro",
    mode: "focus",
    status: "running",
    durationMs: 25 * 60_000,
    endsAt: new Date(Date.now() + 10 * 60_000),
  });
  await page.goto("/?panel=productivity");
  await expect(item(page, "Produtividade")).toHaveAccessibleName(
    "Ir para o painel Produtividade, foco rodando",
  );
  await item(page, "Hoje").click();
  await expect(badge(page, "Produtividade")).toHaveAttribute("data-kind", "progress");
  await clearProductivity();
});
