import { expect, test } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import {
  FABRICA_LABELS,
  GITHUB_TOKEN,
  githubCalls,
  issue,
  pullRequest,
  repository,
  resetGitHub,
  setGitHubState,
} from "./github";

// Repositórios da Central de Atenção em /settings e o retrato de GET /api/attention com o
// GitHub falso (SPEC-85, CA10). O painel em si é da #86.

test.beforeEach(async () => {
  await clearPreferences();
  await resetGitHub();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetGitHub();
  await closeDb();
});

test("salva os repositórios, mantém depois de recarregar e o retrato traz os dois (CA10)", async ({
  page,
}) => {
  await setGitHubState({
    repos: {
      "fernando/fabrica": repository("fernando/fabrica", {
        labels: FABRICA_LABELS,
        issues: [issue("fernando/fabrica", 12, "Spec da tela nova", { labels: ["spec-pronta"] })],
      }),
      "fernando/app": repository("fernando/app", {
        pullRequests: [pullRequest("fernando/app", 7, "Corrige o login", { rollup: "FAILURE" })],
      }),
    },
  });

  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Central de Atenção" });
  const field = group.getByLabel("Repositórios (um por linha, dono/nome)");
  await expect(field).toHaveValue("");
  await field.fill(" https://github.com/fernando/fabrica \n\nfernando/app\n");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  await page.reload();
  await expect(field).toHaveValue("fernando/fabrica\nfernando/app");

  const response = await page.request.get("/api/attention");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");
  const body = await response.json();
  expect(body.repos.map((repo: { fullName: string; convention: string }) => repo)).toEqual([
    expect.objectContaining({ fullName: "fernando/fabrica", convention: "fabrica", status: "ok" }),
    expect.objectContaining({ fullName: "fernando/app", convention: "native", status: "ok" }),
  ]);
  expect(
    body.items.map((item: { repo: string; number: number; category: string }) => [
      item.repo,
      item.number,
      item.category,
    ]),
  ).toEqual([
    ["fernando/app", 7, "ci_failed"],
    ["fernando/fabrica", 12, "spec_awaiting_approval"],
  ]);

  const calls = await githubCalls();
  expect(calls).toHaveLength(1);
  expect(calls[0]).toEqual({
    authorization: `Bearer ${GITHUB_TOKEN}`,
    repos: ["fernando/fabrica", "fernando/app"],
    mutation: false,
  });
});

test("linha inválida recusa o envio, mostra o motivo e preserva o texto (CA3)", async ({
  page,
}) => {
  await setPreferences({ attentionRepos: ["fernando/app"] });
  await page.goto("/settings");
  const field = page
    .getByRole("group", { name: "Central de Atenção" })
    .getByLabel("Repositórios (um por linha, dono/nome)");
  await field.fill("fernando/app\nsó-o-dono");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível salvar" })).toHaveText(
    'Não foi possível salvar: o repositório "só-o-dono" não está no formato dono/nome.',
  );
  await expect(field).toHaveValue("fernando/app\nsó-o-dono");

  await page.reload();
  await expect(field).toHaveValue("fernando/app");
});

test("sem repositórios, o retrato vem vazio sem chamar o GitHub (CA5)", async ({ page }) => {
  const response = await page.request.get("/api/attention");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ repos: [], items: [], viewer: null });
  expect(await githubCalls()).toEqual([]);
});

test("repositório sem acesso não derruba os outros", async ({ page }) => {
  await setPreferences({ attentionRepos: ["fernando/app", "org/privado", "fernando/sumiu"] });
  await setGitHubState({
    repos: { "fernando/app": repository("fernando/app"), "org/privado": "forbidden" },
  });
  const body = await (await page.request.get("/api/attention")).json();
  expect(body.repos.map((repo: { fullName: string; status: string }) => repo.status)).toEqual([
    "ok",
    "forbidden",
    "not_found",
  ]);
});

test("token recusado e GitHub fora do ar viram os códigos do ADR 0007", async ({ page }) => {
  await setPreferences({ attentionRepos: ["fernando/app"] });
  await setGitHubState({ status: 401 });
  const refused = await page.request.get("/api/attention");
  expect(refused.status()).toBe(403);
  expect(await refused.json()).toEqual({ error: "github_unauthorized" });

  await setGitHubState({ status: 502 });
  const down = await page.request.get("/api/attention");
  expect(down.status()).toBe(502);
  expect(await down.json()).toEqual({ error: "github_unavailable" });
});

// Por último: a espera do limite fica guardada no processo do servidor (CA6).
test("limite do GitHub: 429 com a espera, guardada no servidor (CA6)", async ({ page }) => {
  await setPreferences({ attentionRepos: ["fernando/app"] });
  await setGitHubState({ retryAfter: 1 });
  const limited = await page.request.get("/api/attention");
  expect(limited.status()).toBe(429);
  expect(limited.headers()["retry-after"]).toBe("1");
  expect(await limited.json()).toEqual({ error: "github_rate_limited", retryAfterSeconds: 1 });

  await resetGitHub();
  await setGitHubState({ repos: { "fernando/app": repository("fernando/app") } });
  const blocked = await page.request.get("/api/attention");
  expect(blocked.status()).toBe(429);
  expect(await githubCalls()).toEqual([]);

  await expect
    .poll(async () => (await page.request.get("/api/attention")).status(), { timeout: 5_000 })
    .toBe(200);
});
