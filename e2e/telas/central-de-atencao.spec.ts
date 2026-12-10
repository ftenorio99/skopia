import { expect, test, type Page, type TestInfo } from "@playwright/test";

import {
  ATTENTION_REPOS,
  MAXIMUM_REPOS,
  attentionPanel,
  maximumAttention,
  openAttention,
  typicalAttention,
} from "../attention";
import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";
import { repository, resetGitHub, setGitHubState } from "../github";

// Capturas do painel Central de Atenção no Cabine v2 (SPEC-86): três identidades, dois temas,
// paisagem, os filtros, o máximo, os vazios e os estados de falha.

test.use({ timezoneId: "America/Sao_Paulo" });

const REFRESH_MS = 2 * 60_000;

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/atencao--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

// O mesmo aparelho deitado: 844 × 390 no celular; 667 × 375 (iPhone 8 deitado) no computador.
async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetGitHub();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetGitHub();
  await closeDb();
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
  test(`atenção ${state}`, async ({ page }, testInfo) => {
    if (rotate) await landscape(page, testInfo);
    await setPreferences({ ...preferences, attentionRepos: ATTENTION_REPOS });
    await setGitHubState(typicalAttention());
    await openAttention(page);
    await expect(
      attentionPanel(page).getByText("Deploy do Cabine v2 travou na migração"),
    ).toBeVisible();
    await shot(page, testInfo, state);
  });
}

for (const [state, label, visible] of [
  ["em-andamento", "Em andamento", "Repositórios nas Configurações"],
  ["concluido", "Concluído", "docs: registra os números das issues"],
] as const) {
  test(`atenção ${state}`, async ({ page }, testInfo) => {
    await landscape(page, testInfo);
    await setPreferences({ attentionRepos: ATTENTION_REPOS });
    await setGitHubState(typicalAttention());
    await openAttention(page);
    await attentionPanel(page)
      .getByRole("button", { name: new RegExp(`^${label}`) })
      .click();
    await expect(attentionPanel(page).getByText(visible)).toBeVisible();
    await shot(page, testInfo, state);
  });
}

test("atenção maximo", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ attentionRepos: [...MAXIMUM_REPOS, "fernando/privado"] });
  const state = maximumAttention();
  const skopia = state.repos!["fernando/skopia"] as Record<string, unknown>;
  state.repos!["fernando/skopia"] = {
    ...skopia,
    openIssues: { ...(skopia.openIssues as object), totalCount: 500 },
  };
  state.repos!["fernando/privado"] = "forbidden";
  await setGitHubState(state);
  await openAttention(page);
  await expect(attentionPanel(page).getByText("1 de 32")).toBeVisible();
  await shot(page, testInfo, "maximo");
});

test("atenção vazio", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ attentionRepos: ["fernando/kairo"] });
  await setGitHubState({ repos: { "fernando/kairo": repository("fernando/kairo") } });
  await openAttention(page);
  await expect(attentionPanel(page).getByText("Nada pede você agora.")).toBeVisible();
  await shot(page, testInfo, "vazio");
});

test("atenção sem-repositorios", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await openAttention(page);
  await expect(
    attentionPanel(page).getByText("Escolha os repositórios que a Central acompanha."),
  ).toBeVisible();
  await shot(page, testInfo, "sem-repositorios");
});

test("atenção token-recusado", async ({ page }, testInfo) => {
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState({ status: 401 });
  await openAttention(page);
  await expect(attentionPanel(page).getByText(/recusou o token/)).toBeVisible();
  await shot(page, testInfo, "token-recusado");
});

test("atenção sem-acesso", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setPreferences({ attentionRepos: [...ATTENTION_REPOS, "fernando/privado"] });
  await setGitHubState({
    ...typicalAttention(),
    repos: { ...typicalAttention().repos, "fernando/privado": "forbidden" },
  });
  await openAttention(page);
  await expect(attentionPanel(page).getByText("1 repositório sem acesso")).toBeVisible();
  await shot(page, testInfo, "sem-acesso");
});

test("atenção erro", async ({ page }, testInfo) => {
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState({ status: 502 });
  await openAttention(page);
  await expect(attentionPanel(page).getByText("O GitHub não respondeu.")).toBeVisible();
  await shot(page, testInfo, "erro");
});

test("atenção erro-com-cache", async ({ page }, testInfo) => {
  await page.clock.install();
  await landscape(page, testInfo);
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState(typicalAttention());
  await openAttention(page);
  await expect(attentionPanel(page).getByText("1 de 2")).toBeVisible();
  await setGitHubState({ status: 502 });
  await page.clock.fastForward(REFRESH_MS);
  await expect(attentionPanel(page).getByText("O GitHub não respondeu.")).toBeVisible();
  await shot(page, testInfo, "erro-com-cache");
});

test("atenção sessao-expirada", async ({ page }, testInfo) => {
  await page.clock.install();
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState(typicalAttention());
  await openAttention(page);
  await expect(attentionPanel(page).getByText("1 de 2")).toBeVisible();
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.clock.fastForward(REFRESH_MS);
  await expect(attentionPanel(page).getByText("Sessão encerrada.")).toBeVisible();
  await shot(page, testInfo, "sessao-expirada");
  await page.context().addCookies(cookies);
});

// Por último: a espera do limite fica guardada no processo do servidor.
test("atenção limite", async ({ page }, testInfo) => {
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState({ retryAfter: 1 });
  await openAttention(page);
  await expect(attentionPanel(page).getByText(/^Limite do GitHub atingido/)).toBeVisible();
  await shot(page, testInfo, "limite");
  await page.waitForTimeout(1_100);
});
