import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { resetGitHub, setGitHubState, tokenRepo } from "../github";

// Dados típicos do estado `padrao`, sem identidade nem cor: Personal Cockpit e "Cor da
// identidade" marcados (SPEC-64).
const TYPICAL: StoredPreferences = {
  weatherLocation: {
    name: "Brasília",
    latitude: -15.79,
    longitude: -47.88,
    timeZone: "America/Sao_Paulo",
  },
  nightMode: { enabled: true, start: "22:00", end: "06:00" },
  clocks: [
    { timeZone: "America/New_York", label: "Nova York" },
    { timeZone: "Europe/London", label: null },
  ],
  pomodoroDurations: { focus: 50, shortBreak: 10, longBreak: 30 },
  productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  attentionRepos: ["ftenorio99/skopia", "ftenorio99/kairo", "ftenorio99/fabrica"],
};

// Espera as nove miniaturas com a fonte display carregada antes da captura.
async function expectSelector(page: Page, identity: string) {
  await expect(page.locator(`input[name="identity"][value="${identity}"]`)).toBeChecked();
  await expect(page.getByTestId("identity-thumbnail")).toHaveCount(13);
  await page.evaluate(() => document.fonts.ready);
}

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetGitHub();
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("configuracoes padrao", async ({ page }, testInfo) => {
  await setPreferences(TYPICAL);
  await page.addInitScript(() => {
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: class FakeNotification {
        static permission: NotificationPermission = "granted";
        static async requestPermission() {
          return "granted" as NotificationPermission;
        }
      },
    });
  });
  await page.goto("/settings");
  await expect(
    page.getByRole("group", { name: "Relógios (outros fusos)" }).getByLabel("Fuso horário"),
  ).toHaveCount(2);
  await expect(
    page.getByRole("group", { name: "Local do clima" }).getByLabel("Nome do local"),
  ).toHaveValue("Brasília");
  const night = page.getByRole("group", { name: "Modo noturno" });
  await expect(night.getByRole("checkbox", { name: "Ativar modo noturno" })).toBeChecked();
  await expect(night.getByLabel("Início")).toHaveValue("22:00");
  await expect(night.getByLabel("Fim")).toHaveValue("06:00");
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByLabel("Foco")).toHaveValue("50");
  await expect(productivity.getByLabel("Pausa curta")).toHaveValue("10");
  await expect(productivity.getByLabel("Pausa longa")).toHaveValue("30");
  await expectSelector(page, "cockpit");
  await expect(page.getByRole("radio", { name: "Cor da identidade" })).toBeChecked();
  await shot(page, testInfo, "configuracoes", "padrao");
});

const VARIANTS: [string, StoredPreferences, string][] = [
  ["precision", { identity: "precision" }, "precision"],
  ["ambient", { identity: "ambient" }, "ambient"],
  ["tema-claro", { theme: "light" }, "cockpit"],
];
for (const [state, preferences, identity] of VARIANTS) {
  test(`configuracoes ${state}`, async ({ page }, testInfo) => {
    await setPreferences({ ...TYPICAL, ...preferences });
    await page.goto("/settings");
    await expectSelector(page, identity);
    await shot(page, testInfo, "configuracoes", state);
  });
}

test("configuracoes previa", async ({ page }, testInfo) => {
  await setPreferences(TYPICAL);
  await page.goto("/settings");
  await page.getByTestId("identity-option-ambient").click();
  await page.getByRole("radio", { name: "Claro" }).check();
  await page.getByRole("radio", { name: "Azul" }).check();
  await expectSelector(page, "ambient");
  await expect(page.getByTestId("identity-thumbnail").first()).toHaveAttribute(
    "data-accent-choice",
    "blue",
  );
  await shot(page, testInfo, "configuracoes", "previa");
});

test("configuracoes vazio", async ({ page }, testInfo) => {
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Adicionar relógio" })).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Local do clima" }).getByLabel("Nome do local"),
  ).toHaveValue("");
  const night = page.getByRole("group", { name: "Modo noturno" });
  await expect(night.getByRole("checkbox", { name: "Ativar modo noturno" })).not.toBeChecked();
  await expect(night.getByLabel("Início")).toHaveValue("22:00");
  await expect(night.getByLabel("Fim")).toHaveValue("06:00");
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByLabel("Foco")).toHaveValue("25");
  await expect(productivity.getByLabel("Pausa curta")).toHaveValue("5");
  await expect(productivity.getByLabel("Pausa longa")).toHaveValue("15");
  await shot(page, testInfo, "configuracoes", "vazio");
});

test("configuracoes indisponivel", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Notification", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: undefined });
  });
  await page.goto("/settings");
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByText("Vibração indisponível neste navegador.")).toBeVisible();
  await expect(productivity.getByText("Notificações indisponíveis neste navegador")).toBeVisible();
  await shot(page, testInfo, "configuracoes", "indisponivel");
});

test("configuracoes central-de-atencao-erro", async ({ page }, testInfo) => {
  await setPreferences(TYPICAL);
  await page.goto("/settings");
  const field = page
    .getByRole("group", { name: "Central de Atenção" })
    .getByLabel("Repositórios (um por linha, dono/nome)");
  await field.fill("ftenorio99/skopia\nftenorio99/kairo\nsó-o-dono");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Não foi possível salvar" }),
  ).toBeVisible();
  await expectSelector(page, "cockpit");
  await shot(page, testInfo, "configuracoes", "central-de-atencao-erro");
});

// Escolha dos repositórios pela lista do token (SPEC-91): captura só o bloco da Central.
const TOKEN_REPOS = [
  tokenRepo("ftenorio99/skopia", { isPrivate: true, hours: 1 }),
  tokenRepo("ftenorio99/kairo", { isPrivate: true, hours: 3 }),
  tokenRepo("ftenorio99/fabrica", { hours: 30 }),
  tokenRepo("ftenorio99/dotfiles", { hours: 200 }),
  tokenRepo("ftenorio99/focus-dock", { isArchived: true, hours: 4000 }),
];
const MANY_REPOS = Array.from({ length: 14 }, (_, index) =>
  tokenRepo(`ftenorio99/projeto-${String(index + 1).padStart(2, "0")}`, {
    isPrivate: index % 3 === 0,
    hours: index + 1,
  }),
);

async function shotCentral(page: Page, testInfo: TestInfo, state: string) {
  const central = page.locator("#central-de-atencao");
  await central.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await central.screenshot({
    path: `screenshots/configuracoes-central--${state}--${testInfo.project.name}.png`,
  });
}

const central = (page: Page) => page.getByRole("group", { name: "Central de Atenção" });

const LIST_VARIANTS: [string, StoredPreferences][] = [
  ["lista", {}],
  ["lista-precision", { identity: "precision" }],
  ["lista-ambient", { identity: "ambient" }],
  ["lista-tema-claro", { theme: "light" }],
  ["lista-tema-claro-precision", { theme: "light", identity: "precision" }],
  ["lista-tema-claro-ambient", { theme: "light", identity: "ambient" }],
];
for (const [state, preferences] of LIST_VARIANTS) {
  test(`configuracoes central ${state}`, async ({ page }, testInfo) => {
    await setPreferences({
      ...preferences,
      attentionRepos: ["ftenorio99/skopia", "ftenorio99/kairo"],
    });
    await setGitHubState({ tokenRepos: TOKEN_REPOS });
    await page.goto("/settings");
    await expect(central(page).getByText("2 de 10 escolhidos")).toBeVisible();
    await shotCentral(page, testInfo, state);
  });
}

test("configuracoes central filtro", async ({ page }, testInfo) => {
  await setPreferences({ attentionRepos: ["ftenorio99/projeto-03"] });
  await setGitHubState({ tokenRepos: MANY_REPOS });
  await page.goto("/settings");
  await central(page).getByLabel("Filtrar repositórios").fill("projeto-1");
  await expect(central(page).getByRole("checkbox")).toHaveCount(5);
  await shotCentral(page, testInfo, "filtro");
});

test("configuracoes central limite", async ({ page }, testInfo) => {
  await setPreferences({
    attentionRepos: MANY_REPOS.slice(0, 10).map((repo) => repo.nameWithOwner),
  });
  await setGitHubState({ tokenRepos: MANY_REPOS });
  await page.goto("/settings");
  await expect(central(page).getByText(/Limite de 10 atingido/)).toBeVisible();
  await shotCentral(page, testInfo, "limite");
});

test("configuracoes central fora-do-token", async ({ page }, testInfo) => {
  await setPreferences({
    attentionRepos: ["ftenorio99/repositorio-que-saiu-do-token", "ftenorio99/skopia"],
  });
  await setGitHubState({ tokenRepos: TOKEN_REPOS });
  await page.goto("/settings");
  await expect(central(page).getByText("sem acesso pelo token")).toBeVisible();
  await shotCentral(page, testInfo, "fora-do-token");
});

test("configuracoes central carregando", async ({ page }, testInfo) => {
  await page.route("**/api/attention/repositories", () => {
    // Nunca responde: a lista fica carregando.
  });
  await setPreferences({ attentionRepos: ["ftenorio99/skopia"] });
  await page.goto("/settings");
  await expect(central(page).getByText("Carregando repositórios do token…")).toBeVisible();
  await shotCentral(page, testInfo, "carregando");
});

test("configuracoes central token-ausente", async ({ page }, testInfo) => {
  await page.route("**/api/attention/repositories", (route) =>
    route.fulfill({ status: 503, json: { error: "github_not_configured" } }),
  );
  await setPreferences({ attentionRepos: ["ftenorio99/skopia"] });
  await page.goto("/settings");
  await expect(central(page).getByText(/não está configurado/)).toBeVisible();
  await shotCentral(page, testInfo, "token-ausente");
});

test("configuracoes central token-recusado", async ({ page }, testInfo) => {
  await setGitHubState({ status: 401 });
  await setPreferences({ attentionRepos: ["ftenorio99/skopia"] });
  await page.goto("/settings");
  await expect(central(page).getByText("O GitHub recusou o token de leitura.")).toBeVisible();
  await shotCentral(page, testInfo, "token-recusado");
});

test("configuracoes central fora-do-ar", async ({ page }, testInfo) => {
  await setGitHubState({ status: 502 });
  await setPreferences({ attentionRepos: ["ftenorio99/skopia"] });
  await page.goto("/settings");
  await expect(central(page).getByText("O GitHub não respondeu.")).toBeVisible();
  await shotCentral(page, testInfo, "fora-do-ar");
});

test("configuracoes central digitar", async ({ page }, testInfo) => {
  await setPreferences({ attentionRepos: ["ftenorio99/skopia"] });
  await setGitHubState({ tokenRepos: TOKEN_REPOS });
  await page.goto("/settings");
  await central(page).getByRole("button", { name: "Digitar a lista" }).click();
  await expect(central(page).getByRole("button", { name: "Escolher da lista" })).toBeVisible();
  await shotCentral(page, testInfo, "digitar");
});

test("configuracoes central erro-validacao", async ({ page }, testInfo) => {
  await setGitHubState({ tokenRepos: TOKEN_REPOS });
  await page.goto("/settings");
  await central(page).getByRole("button", { name: "Digitar a lista" }).click();
  await central(page)
    .getByLabel("Repositórios (um por linha, dono/nome)")
    .fill("ftenorio99/skopia\nsó-o-dono");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Não foi possível salvar" }),
  ).toBeVisible();
  await page.screenshot({
    path: `screenshots/configuracoes-central--erro-validacao--${testInfo.project.name}.png`,
    fullPage: true,
  });
});

// SPEC-101, SPEC-103, SPEC-122, #130, #138, #140, #154 e #164: o seletor com as treze identidades, marcada cada uma das novas, nos dois
// temas, em 667 × 375 (o iPhone 8 deitado) no computador.
for (const identity of [
  "relay",
  "station",
  "groove",
  "dock",
  "eva",
  "scifi",
  "cosmic",
  "glass",
  "neobrutal",
  "sketch",
  "sketch-board",
] as const) {
  for (const theme of ["dark", "light"] as const) {
    test(`configuracoes ${identity}-${theme}`, async ({ page }, testInfo) => {
      if (testInfo.project.name === "computador") {
        await page.setViewportSize({ width: 667, height: 375 });
      }
      await setPreferences({ ...TYPICAL, identity, theme });
      await page.goto("/settings");
      await expectSelector(page, identity);
      await shot(
        page,
        testInfo,
        "configuracoes",
        `${identity}-${theme === "dark" ? "escuro" : "claro"}`,
      );
    });
  }
}
