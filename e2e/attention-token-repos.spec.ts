import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { githubTokenCalls, resetGitHub, setGitHubState, tokenRepo } from "./github";

// Escolha dos repositórios da Central pela lista do token em /settings (SPEC-91), com o
// GitHub falso.

const group = (page: Page) => page.getByRole("group", { name: "Central de Atenção" });
const list = (page: Page) => group(page).getByRole("group", { name: "Repositórios acompanhados" });
const box = (page: Page, name: string) => list(page).getByRole("checkbox", { name });
const textField = (page: Page) => group(page).getByLabel("Repositórios (um por linha, dono/nome)");

async function save(page: Page) {
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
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

test("lista do token com os escolhidos no topo; salvar grava os marcados (CA1)", async ({
  page,
}) => {
  await setPreferences({ attentionRepos: ["fernando/kairo"] });
  await setGitHubState({
    tokenRepos: [
      tokenRepo("fernando/skopia", { isPrivate: true, hours: 1 }),
      tokenRepo("fernando/kairo", { hours: 5 }),
      tokenRepo("fernando/antigo", { isArchived: true, hours: 900 }),
    ],
  });
  await page.goto("/settings");
  await expect(list(page).getByRole("checkbox")).toHaveCount(3);
  expect(await githubTokenCalls()).toBe(1);
  expect(
    await list(page)
      .getByRole("checkbox")
      .evaluateAll((items) => items.map((item) => item.getAttribute("aria-label"))),
  ).toEqual(["fernando/kairo", "fernando/skopia, privado", "fernando/antigo, arquivado"]);
  await expect(box(page, "fernando/kairo")).toBeChecked();
  await expect(group(page).getByText("1 de 10 escolhidos")).toBeVisible();

  await box(page, "fernando/skopia, privado").check();
  await save(page);
  await page.reload();
  await expect(box(page, "fernando/kairo")).toBeChecked();
  await expect(box(page, "fernando/skopia, privado")).toBeChecked();
  await expect(box(page, "fernando/antigo, arquivado")).not.toBeChecked();
  await expect(group(page).getByText("2 de 10 escolhidos")).toBeVisible();
});

test("limite de 10 desabilita as outras caixas (CA2)", async ({ page }) => {
  const names = Array.from({ length: 12 }, (_, index) => `fernando/repo-${index + 10}`);
  await setPreferences({ attentionRepos: names.slice(0, 9) });
  await setGitHubState({ tokenRepos: names.map((name) => tokenRepo(name)) });
  await page.goto("/settings");
  await box(page, names[9]!).check();
  await expect(group(page).getByText("10 de 10 escolhidos")).toBeVisible();
  await expect(
    group(page).getByText("Limite de 10 atingido. Desmarque um para escolher outro."),
  ).toBeVisible();
  await expect(box(page, names[10]!)).toBeDisabled();

  // O filtro aparece com mais de 10 e esconde sem desmarcar.
  await group(page).getByLabel("Filtrar repositórios").fill("repo-21");
  await expect(list(page).getByRole("checkbox")).toHaveCount(1);
  await save(page);
  await page.reload();
  await expect(group(page).getByText("10 de 10 escolhidos")).toBeVisible();
});

test("escolhido fora do token aparece com aviso e pode sair (CA4)", async ({ page }) => {
  await setPreferences({ attentionRepos: ["fernando/sumiu", "fernando/skopia"] });
  await setGitHubState({ tokenRepos: [tokenRepo("fernando/skopia")] });
  await page.goto("/settings");
  const outside = box(page, "fernando/sumiu, sem acesso pelo token");
  await expect(outside).toBeChecked();
  await outside.uncheck();
  await save(page);
  await page.reload();
  await expect(list(page).getByRole("checkbox")).toHaveCount(1);
  await expect(box(page, "fernando/skopia")).toBeChecked();
});

test("GitHub fora do ar: motivo e campo de texto, que salva (CA5)", async ({ page }) => {
  await setPreferences({ attentionRepos: ["fernando/skopia"] });
  await setGitHubState({ status: 502 });
  await page.goto("/settings");
  await expect(group(page).getByText("O GitHub não respondeu.")).toBeVisible();
  await expect(textField(page)).toHaveValue("fernando/skopia");
  await textField(page).fill("fernando/skopia\nfernando/kairo");
  await save(page);
  await page.reload();
  await expect(textField(page)).toHaveValue("fernando/skopia\nfernando/kairo");
});

test("Digitar a lista e Escolher da lista trocam de modo (CA5)", async ({ page }) => {
  await setGitHubState({
    tokenRepos: [tokenRepo("fernando/skopia"), tokenRepo("fernando/kairo")],
  });
  await page.goto("/settings");
  await box(page, "fernando/skopia").check();
  await group(page).getByRole("button", { name: "Digitar a lista" }).click();
  await expect(textField(page)).toHaveValue("fernando/skopia");
  await textField(page).fill("fernando/kairo");
  await group(page).getByRole("button", { name: "Escolher da lista" }).click();
  await expect(box(page, "fernando/kairo")).toBeChecked();
  await expect(box(page, "fernando/skopia")).not.toBeChecked();
});

for (const viewport of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
  { width: 1280, height: 800 },
]) {
  test(`alvos de 44 px e sem rolagem horizontal em ${viewport.width}×${viewport.height} (CA8)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await setPreferences({ attentionRepos: ["organizacao-com-nome-longo/sumiu-do-token"] });
    await setGitHubState({
      tokenRepos: Array.from({ length: 14 }, (_, index) =>
        tokenRepo(`organizacao-com-nome-longo/repositorio-com-nome-bem-longo-${index}`, {
          isPrivate: index % 2 === 0,
          isArchived: index % 5 === 0,
        }),
      ),
    });
    await page.goto("/settings");
    await expect(list(page).getByRole("checkbox")).toHaveCount(15);
    for (const label of await list(page).locator("label").all()) {
      const rect = await label.boundingBox();
      expect(rect!.height).toBeGreaterThanOrEqual(44 - 0.01);
    }
    const sizes = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
  });
}
