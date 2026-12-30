import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, closeDb, getPreferenceRows, setPreferences } from "./db";
import { AUTH_FILE } from "./test-user";

// Testes de ponta a ponta das preferências (SPEC-10), logados, em 667 x 375 px.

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

function htmlState(page: Page) {
  return page.evaluate(() => {
    const html = document.documentElement;
    return {
      classes: [...html.classList],
      accent: html.dataset.accent,
      accentVar: getComputedStyle(html).getPropertyValue("--accent").trim(),
      ringVar: getComputedStyle(html).getPropertyValue("--ring").trim(),
    };
  });
}

async function currentDot(page: Page) {
  return page
    .locator('[aria-label^="Ir para o painel"][aria-current="true"]')
    .getAttribute("aria-label");
}

async function expectMinTarget(page: Page, locator: ReturnType<Page["getByRole"]>) {
  const box = await locator.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
}

test("sem preferências, / abre em tema escuro, cor verde e painéis padrão, sem alerta (CA2)", async ({
  page,
}) => {
  await page.goto("/");

  expect(await htmlState(page)).toMatchObject({
    accent: "green",
    accentVar: "#00c66d",
  });
  expect((await htmlState(page)).classes).toContain("dark");
  await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport();
  await expect(page.getByRole("button", { name: /^Ir para o painel/ })).toHaveCount(8);
  await expect(preferenceAlert(page)).toHaveCount(0);
});

test("Configurações leva a /settings, com Voltar e Sair, todos com alvo de 44 px (CA16)", async ({
  page,
}) => {
  await page.goto("/");
  const settings = page.getByRole("link", { name: "Configurações", exact: true });
  await expectMinTarget(page, settings);
  await expect(page.getByRole("button", { name: "Sair" })).toHaveCount(0);

  await settings.click();
  await expect(page).toHaveURL("/settings");
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
  await expectMinTarget(page, page.getByRole("link", { name: "Voltar" }));
  await expectMinTarget(page, page.getByRole("button", { name: "Sair" }));

  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page).toHaveURL("/");
});

test("salvar grava as preferências, aplica tema e cor sem recarregar e / segue os painéis (CA3, CA5, CA6)", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page.getByRole("radio", { name: "Escuro" })).toBeChecked();
  // Sem cor guardada, vale "Cor da identidade" (SPEC-64, CA21).
  await expect(page.getByRole("radio", { name: "Cor da identidade" })).toBeChecked();

  await page.getByRole("radio", { name: "Claro" }).check();
  await page.getByRole("radio", { name: "Azul" }).check();
  await page.getByRole("button", { name: "Subir Tarefas" }).click();
  await page.getByRole("button", { name: "Subir Tarefas" }).click();
  await page.getByRole("checkbox", { name: "Agenda visível" }).uncheck();
  await page.getByRole("radio", { name: "Hoje inicial" }).check();

  // Uma marca na janela: se a página recarregar, ela some.
  await page.evaluate(() => Object.assign(window, { skopiaMarker: true }));
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  await expect.poll(async () => (await htmlState(page)).classes).toContain("light");
  const state = await htmlState(page);
  expect(state.classes).not.toContain("dark");
  expect(state).toMatchObject({ accent: "blue", accentVar: "#1f5fc4", ringVar: "#1f5fc4" });
  expect(await page.evaluate(() => "skopiaMarker" in window)).toBe(true);

  expect(await getPreferenceRows()).toEqual([
    {
      theme: "light",
      accent: "blue",
      panels: {
        order: [
          "tasks",
          "today",
          "agenda",
          "weather",
          "productivity",
          "spotify",
          "windy",
          "attention",
        ],
        hidden: ["agenda"],
        initial: "today",
      },
      clocks: [],
    },
  ]);

  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: /^Ir para o painel/ })).toHaveCount(7);
  expect(
    await page
      .getByRole("button", { name: /^Ir para o painel/ })
      .evaluateAll((dots) => dots.map((dot) => dot.getAttribute("aria-label"))),
  ).toEqual([
    "Ir para o painel Tarefas",
    "Ir para o painel Hoje",
    "Ir para o painel Clima",
    "Ir para o painel Produtividade",
    "Ir para o painel Spotify",
    "Ir para o painel Mapa Windy",
    "Ir para o painel Atenção",
  ]);
  await expect.poll(() => currentDot(page)).toBe("Ir para o painel Hoje");
  await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport();

  // Depois de recarregar, continua valendo: vem do servidor.
  await page.reload();
  expect((await htmlState(page)).classes).toContain("light");
});

test("o tema vem aplicado no HTML do servidor, sem JavaScript (CA4)", async ({ browser }) => {
  const context = await browser.newContext({ storageState: AUTH_FILE, javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await setPreferences({ theme: "light" });
    await page.goto("/");
    const lightClasses = await page.locator("html").getAttribute("class");
    expect(lightClasses?.split(" ")).toContain("light");
    expect(lightClasses?.split(" ")).not.toContain("dark");

    await setPreferences({ theme: "dark" });
    await page.goto("/");
    const darkClasses = await page.locator("html").getAttribute("class");
    expect(darkClasses?.split(" ")).toContain("dark");
    expect(darkClasses?.split(" ")).not.toContain("light");
  } finally {
    await context.close();
  }
});

test("com azul salvo, --accent é #5c9dff no escuro e #1f5fc4 no claro (CA5)", async ({ page }) => {
  await setPreferences({ theme: "dark", accent: "blue" });
  await page.goto("/");
  expect(await htmlState(page)).toMatchObject({
    accent: "blue",
    accentVar: "#5c9dff",
    ringVar: "#5c9dff",
  });

  await setPreferences({ theme: "light", accent: "blue" });
  await page.reload();
  expect(await htmlState(page)).toMatchObject({
    accent: "blue",
    accentVar: "#1f5fc4",
    ringVar: "#1f5fc4",
  });
});

test("/login sem sessão usa tema escuro e cor verde mesmo com preferências salvas (CA7)", async ({
  browser,
}) => {
  await setPreferences({ theme: "light", accent: "blue" });
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  try {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    const state = await htmlState(page);
    expect(state.classes).toContain("dark");
    expect(state).toMatchObject({ accent: "green", accentVar: "#00c66d" });
  } finally {
    await context.close();
  }
});

test("tema inválido no banco: padrão no tema, cor salva, alerta e / navegável (CA8)", async ({
  page,
}) => {
  await setPreferences({ theme: "sepia", accent: "blue" });
  await page.goto("/");

  await expect(preferenceAlert(page)).toHaveText(
    'A preferência "Tema" tem um valor que o skopia não reconhece. Está valendo o padrão (Escuro). Para corrigir, salve suas preferências em Configurações.',
  );
  await expect(preferenceAlert(page)).not.toContainText("sepia");
  const state = await htmlState(page);
  expect(state.classes).toContain("dark");
  expect(state).toMatchObject({ accent: "blue", accentVar: "#5c9dff" });

  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect.poll(() => currentDot(page)).toBe("Ir para o painel Agenda");

  await preferenceAlert(page).getByRole("link", { name: "Configurações", exact: true }).click();
  await expect(page).toHaveURL("/settings");
});

test("com campos inválidos, /settings vem com o padrão e salvar faz o alerta sumir (CA10)", async ({
  page,
}) => {
  await setPreferences({ theme: "light", accent: "Blue", panels: "texto" });
  await page.goto("/settings");

  await expect(preferenceAlert(page).locator("p")).toHaveCount(2);
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
  // Cor inválida vale "Cor da identidade" no v2 (SPEC-63, `accentChoice`; SPEC-64, CA21).
  await expect(page.getByRole("radio", { name: "Cor da identidade" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Hoje inicial" })).toBeChecked();

  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
  await expect(preferenceAlert(page)).toHaveCount(0);

  expect(await getPreferenceRows()).toEqual([
    {
      theme: "light",
      accent: "identity",
      panels: {
        order: [
          "today",
          "agenda",
          "tasks",
          "weather",
          "productivity",
          "spotify",
          "windy",
          "attention",
        ],
        hidden: [],
        initial: "today",
      },
      clocks: [],
    },
  ]);
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport();
  await expect(preferenceAlert(page)).toHaveCount(0);
});

test("envio adulterado não grava e mostra o motivo como texto (CA11)", async ({ page }) => {
  await page.goto("/settings");
  await page
    .getByRole("radio", { name: "Escuro" })
    .evaluate((input: HTMLInputElement) => (input.value = "<script>alert(1)</script>"));

  await page.getByRole("button", { name: "Salvar" }).click();

  const error = page.getByRole("alert").filter({ hasText: "Não foi possível salvar" });
  await expect(error).toHaveText("Não foi possível salvar: o tema escolhido é inválido.");
  await expect(error.locator("script")).toHaveCount(0);
  expect(await getPreferenceRows()).toEqual([]);
});

test("painéis inválidos no salvar não gravam e mostram o motivo (CA12)", async ({ page }) => {
  await page.goto("/settings");
  const error = page.getByRole("alert").filter({ hasText: "Não foi possível salvar" });

  await page.getByRole("checkbox", { name: "Hoje visível" }).uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(error).toHaveText(
    "Não foi possível salvar: o painel inicial precisa estar visível.",
  );

  await page.getByRole("checkbox", { name: "Hoje visível" }).check();
  await page
    .locator("form", { has: page.getByRole("button", { name: "Salvar" }) })
    .evaluate((form) => {
      const extra = document.createElement("input");
      extra.type = "hidden";
      extra.name = "order";
      extra.value = "today";
      form.append(extra);
    });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(error).toHaveText("Não foi possível salvar: a ordem dos painéis é inválida.");

  expect(await getPreferenceRows()).toEqual([]);
});

test("Subir e Descer ficam desabilitados nas pontas e têm alvo de 44 px (CA13)", async ({
  page,
}) => {
  await page.goto("/settings");

  await expect(page.getByRole("button", { name: "Subir Hoje" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Descer Atenção" })).toBeDisabled();
  for (const title of [
    "Hoje",
    "Agenda",
    "Tarefas",
    "Clima",
    "Produtividade",
    "Spotify",
    "Mapa Windy",
    "Atenção",
  ]) {
    await expectMinTarget(page, page.getByRole("button", { name: `Subir ${title}` }));
    await expectMinTarget(page, page.getByRole("button", { name: `Descer ${title}` }));
  }
  await expectMinTarget(page, page.getByRole("button", { name: "Salvar" }));
});

test("duplo clique em Salvar grava uma linha só, com o estado escolhido (CA14)", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Violeta" }).check();

  await page.getByRole("button", { name: "Salvar" }).dblclick();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  const rows = await getPreferenceRows();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ theme: "dark", accent: "violet" });
});

test("sem sessão, /settings vai a /login e salvar não grava nada (CA15)", async ({
  page,
  browser,
}) => {
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const anonymousPage = await anonymous.newPage();
    await anonymousPage.goto("/settings");
    await expect(anonymousPage).toHaveURL("/login");
  } finally {
    await anonymous.close();
  }

  await page.goto("/settings");
  await page.getByRole("radio", { name: "Claro" }).check();
  await page.context().clearCookies();
  await page.getByRole("button", { name: "Salvar" }).click();
  // O proxy responde ao envio sem cookie com redirecionamento para /login: nada chega à action,
  // e o formulário confere a sessão e leva ao login (CA12 da #114).
  await expect(page).toHaveURL("/login", { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  await expect(page.getByText("This page couldn't load")).toHaveCount(0);
  expect(await getPreferenceRows()).toEqual([]);
});

test("sem rede, salvar mostra o erro e grava quando a rede volta (CA11 da #114)", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Claro" }).check();
  // Só o envio e a conferência da sessão caem; os GETs da página seguem.
  await page.route("**/settings", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await page.route("**/api/auth/get-session*", (route) => route.abort());

  await page.getByRole("button", { name: "Salvar" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: "Não foi possível salvar. Tente de novo." }),
  ).toBeVisible();
  await expect(page).toHaveURL("/settings");
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Salvar" })).toBeEnabled();
  expect(await getPreferenceRows()).toEqual([]);

  await page.unrouteAll();
  await page.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
  expect(await getPreferenceRows()).toMatchObject([{ theme: "light" }]);
});
