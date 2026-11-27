import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb, getPreferenceRows, setPreferences } from "./db";
import { AUTH_FILE } from "./test-user";

// Testes de ponta a ponta do painel Hoje e relógios (SPEC-12), em 667 × 375 px.

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

function preferenceAlert(page: Page) {
  return page.getByRole("alert").filter({ hasText: "A preferência" });
}

function formErrorAlert(page: Page) {
  return page.getByRole("alert").filter({ hasText: "Não foi possível salvar:" });
}

function clocksGroup(page: Page) {
  return page.getByRole("group", { name: "Relógios (outros fusos)" });
}

async function expectMinTarget(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
}

test("sem clocks salvos, / abre o painel Hoje com relógio principal, data em português e sem fusos secundários (CA2)", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-01-15T13:30:00Z"));
  await page.goto("/");

  const today = page.getByRole("region", { name: "Hoje" });
  await expect(today).toBeInViewport();
  await expect(today.locator("time").first()).toHaveText(/^\d{2}:\d{2}$/);
  await expect(today.locator("p").first()).toContainText("janeiro");
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toHaveCount(0);
});

test("com clocks salvos, painel Hoje exibe fusos secundários sem rolagem interna em 667 × 375 px (CA5)", async ({
  page,
}) => {
  await setPreferences({
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
      { timeZone: "Asia/Tokyo", label: "Tóquio" },
      { timeZone: "America/Sao_Paulo", label: "São Paulo" },
    ],
  });
  await page.clock.setFixedTime(new Date("2026-01-15T13:30:00Z"));
  await page.goto("/");

  const list = page.getByRole("list", { name: "Relógios de outros fusos" });
  await expect(list).toBeVisible();
  await expect(list).toContainText("Nova York");
  await expect(list).toContainText("08:30");
  await expect(list).toContainText("London");
  await expect(list).toContainText("13:30");
  await expect(list).toContainText("Tóquio");
  await expect(list).toContainText("22:30");
  await expect(list).toContainText("São Paulo");
  await expect(list).toContainText("10:30");

  const today = page.getByRole("region", { name: "Hoje" });
  const overflow = await today.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight);
});

test("clocks inválido no banco exibe alerta de Relógios e mantém painel Hoje com padrão (CA4)", async ({
  page,
}) => {
  await setPreferences({ clocks: "invalido" });
  await page.goto("/");

  const alert = preferenceAlert(page);
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(
    'A preferência "Relógios" tem um valor que o skopia não reconhece. Está valendo o padrão (nenhum relógio adicional).',
  );
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toHaveCount(0);

  await page.goto("/settings");
  await expect(preferenceAlert(page)).toBeVisible();
  await expect(clocksGroup(page).getByLabel("Fuso horário")).toHaveCount(0);
});

test("em /settings, adiciona até 4 relógios, remove item, valida alvos de 44 px e salva no banco (CA7, CA8)", async ({
  page,
}) => {
  await page.goto("/settings");

  const addButton = page.getByRole("button", { name: "Adicionar relógio" });
  await expectMinTarget(addButton);

  for (let i = 0; i < 4; i += 1) {
    await addButton.click();
  }
  await expect(addButton).toBeDisabled();

  const tzInputs = clocksGroup(page).getByLabel("Fuso horário");
  const labelInputs = clocksGroup(page).getByLabel("Rótulo (opcional)");
  await expect(tzInputs).toHaveCount(4);

  await expectMinTarget(tzInputs.nth(0));
  await expectMinTarget(labelInputs.nth(0));
  await expectMinTarget(page.getByRole("button", { name: "Remover relógio 1" }));

  await tzInputs.nth(0).fill("America/New_York");
  await labelInputs.nth(0).fill("Nova York");
  await tzInputs.nth(1).fill("Europe/London");
  await tzInputs.nth(2).fill("Asia/Tokyo");
  await labelInputs.nth(2).fill("Tóquio");

  // Remove o 4º item vazio e salva os 3 restantes.
  await page.getByRole("button", { name: "Remover relógio 4" }).click();
  await expect(addButton).toBeEnabled();

  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status")).toHaveText("Preferências salvas.");

  const [row] = await getPreferenceRows();
  expect(row.clocks).toEqual([
    { timeZone: "America/New_York", label: "Nova York" },
    { timeZone: "Europe/London", label: null },
    { timeZone: "Asia/Tokyo", label: "Tóquio" },
  ]);

  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toContainText(
    "Nova York",
  );
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toContainText(
    "London",
  );
});

test("recusa fuso inválido, rótulo > 30 chars, > 4 relógios e trata XSS como texto puro (CA9, CA10)", async ({
  page,
}) => {
  await page.goto("/settings");

  const addButton = page.getByRole("button", { name: "Adicionar relógio" });
  await addButton.click();

  // Fuso vazio
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formErrorAlert(page)).toHaveText(
    "Não foi possível salvar: o fuso horário informado é inválido.",
  );
  expect(await getPreferenceRows()).toHaveLength(0);

  // Fuso inválido
  await clocksGroup(page).getByLabel("Fuso horário").fill("Mars/Olympus");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formErrorAlert(page)).toHaveText(
    "Não foi possível salvar: o fuso horário informado é inválido.",
  );
  expect(await getPreferenceRows()).toHaveLength(0);

  // Rótulo com texto malicioso (<= 30 chars) é salvo como texto puro
  await clocksGroup(page).getByLabel("Fuso horário").fill("UTC");
  await page.getByLabel("Rótulo (opcional)").fill("<script>alert(1)</script>");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  await page.goto("/");
  const list = page.getByRole("list", { name: "Relógios de outros fusos" });
  await expect(list).toContainText("<script>alert(1)</script>");

  // Abuso de limite via DOM adulterado (> 30 chars e > 4 relógios)
  await page.goto("/settings");
  await page.evaluate(() => {
    const form = document.querySelector("form");
    if (!form) return;
    const label = form.querySelector('input[name="clockLabel"]') as HTMLInputElement;
    label.removeAttribute("maxlength");
    label.value = "a".repeat(31);
  });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formErrorAlert(page)).toHaveText(
    "Não foi possível salvar: o rótulo do relógio deve ter no máximo 30 caracteres.",
  );

  // Restaura rótulo válido e injeta 5 relógios no form
  await page.evaluate(() => {
    const form = document.querySelector("form");
    if (!form) return;
    const label = form.querySelector('input[name="clockLabel"]') as HTMLInputElement;
    label.value = "OK";
    for (let i = 0; i < 4; i += 1) {
      const tz = document.createElement("input");
      tz.type = "hidden";
      tz.name = "clockTimeZone";
      tz.value = "UTC";
      const lb = document.createElement("input");
      lb.type = "hidden";
      lb.name = "clockLabel";
      lb.value = "";
      form.append(tz, lb);
    }
  });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formErrorAlert(page)).toHaveText(
    "Não foi possível salvar: escolha no máximo 4 relógios adicionais.",
  );
});

test("duplo envio em Salvar processa um envio por vez e grava estado único (CA12)", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Adicionar relógio" }).click();
  await clocksGroup(page).getByLabel("Fuso horário").fill("Europe/Lisbon");
  await page.getByLabel("Rótulo (opcional)").fill("Lisboa");

  const saveButton = page.getByRole("button", { name: "Salvar" });
  await Promise.all([saveButton.click(), saveButton.click({ force: true })]);

  await expect(page.getByRole("status")).toHaveText("Preferências salvas.");
  const rows = await getPreferenceRows();
  expect(rows).toHaveLength(1);
  expect(rows[0].clocks).toEqual([{ timeZone: "Europe/Lisbon", label: "Lisboa" }]);
});

test.describe("sem sessão", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("sem sessão, /settings redireciona para /login (CA11)", async ({ page }) => {
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test("limpar cookies antes de salvar em /settings não grava no banco e recarregar leva a /login (CA11)", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 667, height: 375 },
    hasTouch: true,
    storageState: AUTH_FILE,
  });
  const page = await context.newPage();

  try {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Adicionar relógio" }).click();
    await clocksGroup(page).getByLabel("Fuso horário").fill("Europe/Paris");
    await context.clearCookies();

    await page.getByRole("button", { name: "Salvar" }).click();
    await page.reload();
    await expect(page).toHaveURL(/\/login$/);
    expect(await getPreferenceRows()).toHaveLength(0);
  } finally {
    await context.close();
  }
});
