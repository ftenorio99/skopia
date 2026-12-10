// Dados e acesso ao painel Central de Atenção nos testes (SPEC-86), sobre o GitHub falso.
import { expect, type Page } from "@playwright/test";

import { FABRICA_LABELS, issue, pullRequest, repository, type GitHubState } from "./github";

export const ATTENTION_REPOS = ["fernando/skopia", "fernando/kairo"];

// As seis categorias de atenção (7 itens, 2 páginas), 2 em andamento e 2 concluídos, em um
// repositório da Fábrica e um nativo, do mesmo dono.
export function typicalAttention(): GitHubState {
  return {
    viewer: "fernando",
    repos: {
      "fernando/skopia": repository("fernando/skopia", {
        labels: [...FABRICA_LABELS, "escalonado", "acao-externa", "pronto-revisao"],
        issues: [
          issue("fernando/skopia", 101, "Deploy do Cabine v2 travou na migração", {
            labels: ["escalonado"],
            hours: 2,
          }),
          issue("fernando/skopia", 102, "Criar o token fine-grained no GitHub", {
            labels: ["acao-externa"],
            hours: 5,
          }),
          issue("fernando/skopia", 86, "Painel Central de Atenção", {
            labels: ["agente", "spec-pronta"],
            hours: 1,
          }),
          issue("fernando/skopia", 90, "Qual fuso usar no relógio do Hoje?", {
            labels: ["precisa-info"],
            hours: 26,
          }),
          issue("fernando/skopia", 84, "Cliente GraphQL do GitHub", {
            labels: ["pronto-revisao"],
            hours: 3,
          }),
          issue("fernando/skopia", 85, "Repositórios nas Configurações", {
            labels: ["agente", "spec-aprovada"],
            hours: 6,
          }),
        ],
        pullRequests: [
          pullRequest("fernando/skopia", 89, "feat: adiciona a rota /api/attention", {
            rollup: "FAILURE",
            hours: 1,
          }),
        ],
        merged: [{ number: 87, title: "docs: registra os números das issues", hours: 20 }],
      }),
      "fernando/kairo": repository("fernando/kairo", {
        pullRequests: [
          pullRequest("fernando/kairo", 12, "Corrige o login com passkey", { hours: 4 }),
          pullRequest("fernando/kairo", 13, "Exporta as tarefas em CSV", {
            isDraft: true,
            hours: 30,
          }),
        ],
        merged: [{ number: 11, title: "Atualiza o Node para a 26", hours: 50 }],
      }),
    },
  };
}

// Pior caso: 126 itens de atenção com títulos de 200 caracteres ("99+" no total, 32
// páginas), em repositórios de donos diferentes (o nome mostra o dono).
const LONG_TITLE = "Revisar a integração com o serviço de pagamentos recorrentes ".repeat(5);

export function maximumAttention(): GitHubState {
  const labels = ["escalonado", "acao-externa", "spec-pronta", "precisa-info", "pronto-revisao"];
  return {
    viewer: "fernando",
    repos: {
      "fernando/skopia": repository("fernando/skopia", {
        labels: [...FABRICA_LABELS, "escalonado", "acao-externa", "pronto-revisao"],
        issues: Array.from({ length: 120 }, (_, index) =>
          issue("fernando/skopia", 1000 + index, `${index + 1} ${LONG_TITLE}`.slice(0, 200), {
            labels: [labels[index % labels.length]!],
            hours: index + 1,
          }),
        ),
      }),
      "organizacao-com-nome-longo/repositorio-com-nome-longo": repository(
        "organizacao-com-nome-longo/repositorio-com-nome-longo",
        {
          pullRequests: Array.from({ length: 5 }, (_, index) =>
            pullRequest(
              "organizacao-com-nome-longo/repositorio-com-nome-longo",
              20000 + index,
              `${LONG_TITLE}`.slice(0, 200),
              { rollup: "FAILURE", hours: index + 2 },
            ),
          ),
          branchRollup: "FAILURE",
        },
      ),
    },
  };
}

export const MAXIMUM_REPOS = [
  "fernando/skopia",
  "organizacao-com-nome-longo/repositorio-com-nome-longo",
];

export function attentionPanel(page: Page) {
  return page.locator('[aria-label="8 de 8: Atenção"] > div');
}

export async function openAttention(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Atenção" }).click();
  await expect(page.locator('[aria-label="8 de 8: Atenção"]')).toBeInViewport({ ratio: 1 });
  await expect(attentionPanel(page).getByRole("status")).not.toHaveText("Carregando…");
  await page.evaluate(() => document.fonts.ready);
}
