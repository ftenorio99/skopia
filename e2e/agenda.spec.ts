import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, closeDb } from "./db";
import { kairoCalls, kairoEvent, resetKairo, setKairoState } from "./kairo";

// Testes de ponta a ponta do painel Agenda (SPEC-14), logados, em 667 x 375 px com toque,
// contra o kairo falso e com o relógio do navegador fixado no começo.

const NOW = new Date("2026-11-26T12:00:00-03:00");
const INTERVAL_MS = 5 * 60_000;

function agendaPanel(page: Page) {
  return page.locator('[aria-label="2 de 5: Agenda"]');
}

async function openAgenda(page: Page) {
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect(agendaPanel(page)).toBeInViewport({ ratio: 1 });
}

const dayButton = (page: Page, date: string) => agendaPanel(page).locator(`[data-date="${date}"]`);
const status = (page: Page) => agendaPanel(page).getByRole("status");
const alert = (page: Page) => agendaPanel(page).getByRole("alert");
const retry = (page: Page) => agendaPanel(page).getByRole("button", { name: "Tentar de novo" });

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await resetKairo();
  await closeDb();
});

test("GET /api/agenda sem sessão responde 401 (CA1)", async ({ baseURL }) => {
  const response = await fetch(`${baseURL}/api/agenda`);

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ error: "unauthorized" });
  expect(await kairoCalls()).toEqual([]);
});

test("abre no mês atual com hoje selecionado, marca dias e lista eventos sem rolagem interna (CA7)", async ({
  page,
}) => {
  await setKairoState({
    events: [
      kairoEvent("hoje-manha", {
        title: "Daily",
        startDate: "2026-11-26",
        endDate: "2026-11-26",
        startTime: "09:30",
        endTime: "10:00",
      }),
      kairoEvent("hoje-dia-todo", {
        title: "Feriado local",
        allDay: true,
        startDate: "2026-11-26",
        endDate: "2026-11-26",
        startTime: null,
        endTime: null,
      }),
      kairoEvent("multi-dia", {
        title: "Conferência",
        startDate: "2026-11-28",
        endDate: "2026-11-30",
        startTime: "14:00",
        endTime: "18:00",
      }),
    ],
  });

  await page.goto("/");
  await openAgenda(page);

  await expect(agendaPanel(page).getByRole("heading", { name: "Novembro 2026" })).toBeVisible();
  await expect(dayButton(page, "2026-11-26")).toHaveAttribute("aria-pressed", "true");
  await expect(dayButton(page, "2026-11-26")).toHaveAttribute("aria-current", "date");
  await expect(dayButton(page, "2026-11-26")).toHaveAttribute("data-has-event", "true");
  await expect(dayButton(page, "2026-11-28")).toHaveAttribute("data-has-event", "true");
  await expect(dayButton(page, "2026-11-29")).toHaveAttribute("data-has-event", "true");
  await expect(dayButton(page, "2026-11-30")).toHaveAttribute("data-has-event", "true");
  await expect(dayButton(page, "2026-11-27")).not.toHaveAttribute("data-has-event", "true");

  await expect(agendaPanel(page).getByText("Hoje · 26/11")).toBeVisible();
  const items = agendaPanel(page).getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText("Dia inteiro");
  await expect(items.nth(0)).toContainText("Feriado local");
  await expect(items.nth(1)).toContainText("09:30–10:00");
  await expect(items.nth(1)).toContainText("Daily");

  // Sem rolagem interna na tela de 667 x 375 px.
  const overflow = await agendaPanel(page).evaluate(
    (el) => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("troca de dia atualiza lista, dia vazio mostra aviso e título HTML é texto literal (CA8)", async ({
  page,
}) => {
  await setKairoState({
    events: [
      kairoEvent("xss", {
        title: "<script>alert(1)</script>",
        startDate: "2026-11-27",
        endDate: "2026-11-27",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
  });

  let dialogOpened = false;
  page.on("dialog", () => {
    dialogOpened = true;
  });

  await page.goto("/");
  await openAgenda(page);

  await expect(agendaPanel(page).getByText("Nenhum evento neste dia.")).toBeVisible();

  await dayButton(page, "2026-11-27").tap();
  await expect(agendaPanel(page).getByText("Sex · 27/11")).toBeVisible();
  await expect(agendaPanel(page).getByRole("listitem").first()).toContainText(
    "<script>alert(1)</script>",
  );
  expect(dialogOpened).toBe(false);
});

test("navega entre meses e volta para hoje (CA9)", async ({ page }) => {
  await setKairoState({
    events: [
      kairoEvent("nov", { title: "Evento Nov", startDate: "2026-11-26", endDate: "2026-11-26" }),
      kairoEvent("dez", { title: "Evento Dez", startDate: "2026-12-01", endDate: "2026-12-01" }),
      kairoEvent("out", { title: "Evento Out", startDate: "2026-10-05", endDate: "2026-10-05" }),
    ],
  });

  await page.goto("/");
  await openAgenda(page);

  await expect(agendaPanel(page).getByRole("button", { name: "Hoje" })).toBeDisabled();
  await expect(agendaPanel(page).getByText("Evento Nov")).toBeVisible();

  await agendaPanel(page).getByRole("button", { name: "Próximo mês" }).tap();
  await expect(agendaPanel(page).getByRole("heading", { name: "Dezembro 2026" })).toBeVisible();
  await expect(dayButton(page, "2026-12-01")).toHaveAttribute("aria-pressed", "true");
  await expect(agendaPanel(page).getByText("Evento Dez")).toBeVisible();
  await expect(agendaPanel(page).getByRole("button", { name: "Hoje" })).toBeEnabled();

  await agendaPanel(page).getByRole("button", { name: "Hoje" }).tap();
  await expect(agendaPanel(page).getByRole("heading", { name: "Novembro 2026" })).toBeVisible();
  await expect(dayButton(page, "2026-11-26")).toHaveAttribute("aria-pressed", "true");
  await expect(agendaPanel(page).getByText("Evento Nov")).toBeVisible();

  await agendaPanel(page).getByRole("button", { name: "Mês anterior" }).tap();
  await expect(agendaPanel(page).getByRole("heading", { name: "Outubro 2026" })).toBeVisible();
  await expect(dayButton(page, "2026-10-05")).toHaveAttribute("data-has-event", "true");

  const calls = await kairoCalls();
  expect(calls.some((c) => c.path === "/api/v1/eventos" && c.query.includes("2026-12-01"))).toBe(
    true,
  );
  expect(calls.some((c) => c.path === "/api/v1/eventos" && c.query.includes("2026-10-01"))).toBe(
    true,
  );
});

test("mantém cache em falha subsequente e exibe mensagens de erro do ADR 0007 (CA10)", async ({
  page,
}) => {
  await setKairoState({
    events: [
      kairoEvent("cached", {
        title: "Evento em cache",
        startDate: "2026-11-26",
        endDate: "2026-11-26",
      }),
    ],
  });

  await page.goto("/");
  await openAgenda(page);
  await expect(agendaPanel(page).getByText("Evento em cache")).toBeVisible();
  await expect(status(page)).toHaveText("Atualizado agora");

  // Falha no próximo ciclo mantém dados em cache e muda status para Erro ao atualizar (ou Desatualizado após 15 min).
  await setKairoState({ eventsStatus: 502 });
  await page.clock.fastForward(INTERVAL_MS);
  await expect(status(page)).toHaveText("Erro ao atualizar");
  await expect(agendaPanel(page).getByText("Evento em cache")).toBeVisible();
  await expect(alert(page)).toHaveText("O kairo não respondeu.");
  await expect(retry(page)).toBeVisible();

  // Sem cache (mês seguinte nunca carregado), exibe mensagens por código.
  await setKairoState({ eventsStatus: 401 });
  await agendaPanel(page).getByRole("button", { name: "Próximo mês" }).tap();
  await expect(alert(page)).toHaveText("Token do kairo recusado.");
  await expect(retry(page)).toBeVisible();

  await setKairoState({ eventsStatus: 429 });
  await retry(page).tap();
  await expect(alert(page)).toHaveText("Limite do kairo atingido.");
  await expect(retry(page)).toHaveCount(0);
});

test("mostra Sessão encerrada e link Entrar quando a sessão expira (CA10)", async ({ page }) => {
  await setKairoState({ events: [] });
  await page.goto("/");
  await openAgenda(page);
  await expect(status(page)).toHaveText("Atualizado agora");

  await page.context().clearCookies();
  await page.clock.fastForward(INTERVAL_MS);

  await expect(status(page)).toHaveText("Sem autorização");
  await expect(alert(page)).toHaveText("Sessão encerrada.");
  await expect(agendaPanel(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
    "href",
    "/login",
  );
});
