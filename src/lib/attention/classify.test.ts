// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  FABRICA_REPO_LABELS,
  FIXTURE_NOW,
  graphqlData,
  hoursAgo,
  issueNode,
  prNode,
  repoNode,
} from "@/lib/github/__fixtures__/attention";
import { parseAttentionResult, parseRepoRefs } from "@/lib/github/attention-query";

import { classifyAttention, detectConvention } from "./classify";

type Node = Record<string, unknown>;

function classify(repos: Node[], viewer = "eu") {
  const names = repos.map((repo) => repo.nameWithOwner as string);
  const raw = parseAttentionResult(
    { data: graphqlData(repos, viewer), errors: [] },
    parseRepoRefs(names),
  );
  return classifyAttention(raw, FIXTURE_NOW);
}

function categoryOf(repo: Node): string | null {
  const { items } = classify([repo]);
  expect(items.length).toBeLessThanOrEqual(1);
  return items[0]?.category ?? null;
}

const fabrica = (options: Parameters<typeof repoNode>[1]) =>
  repoNode("dono/app", { labels: FABRICA_REPO_LABELS, ...options });
const native = (options: Parameters<typeof repoNode>[1]) =>
  repoNode("dono/app", { labels: ["bug", "agente", "spec-pronta"], ...options });

describe("detectConvention (CA5)", () => {
  it("fabrica só com spec-pronta e spec-aprovada", () => {
    expect(detectConvention(["spec-pronta", "spec-aprovada"])).toBe("fabrica");
    expect(detectConvention(["spec-pronta"])).toBe("native");
    expect(detectConvention(["spec-aprovada", "agente"])).toBe("native");
    expect(detectConvention([])).toBe("native");
  });

  it("num repositório nativo as labels dos itens são ignoradas", () => {
    expect(categoryOf(native({ issues: [issueNode(1, { labels: ["escalonado"] })] }))).toBeNull();
    expect(categoryOf(native({ issues: [issueNode(1, { labels: ["spec-pronta"] })] }))).toBeNull();
    expect(classify([native({})]).repos[0].convention).toBe("native");
    expect(classify([fabrica({})]).repos[0].convention).toBe("fabrica");
  });
});

describe("classifyAttention: tabela (CA6)", () => {
  it.each([
    [["escalonado"], "escalated"],
    [["acao-externa"], "external_action"],
    [["spec-pronta"], "spec_awaiting_approval"],
    [["precisa-info"], "awaiting_info"],
    [["pronto-revisao"], "ready_for_review"],
    [["em-andamento"], "in_progress"],
    [["spec-aprovada"], "in_progress"],
    [["agente"], "in_progress"],
    [["spec-pronta", "spec-aprovada"], "in_progress"],
    [["agente", "precisa-info"], "awaiting_info"],
    [["escalonado", "spec-pronta", "acao-externa"], "escalated"],
    [["bug"], null],
  ])("issue com %j na Fábrica → %s", (labels, expected) => {
    expect(categoryOf(fabrica({ issues: [issueNode(1, { labels })] }))).toBe(expected);
  });

  it("issue atribuída a mim fica em andamento, nos dois tipos", () => {
    expect(categoryOf(native({ issues: [issueNode(1, { assignees: ["eu"] })] }))).toBe(
      "in_progress",
    );
    expect(categoryOf(native({ issues: [issueNode(1, { assignees: ["outra"] })] }))).toBeNull();
  });

  it("PR: CI falhando, pronto para revisão, rascunho e mudanças pedidas", () => {
    expect(categoryOf(native({ prs: [prNode(1, { rollup: "FAILURE" })] }))).toBe("ci_failed");
    expect(categoryOf(native({ prs: [prNode(1, { rollup: "ERROR" })] }))).toBe("ci_failed");
    expect(categoryOf(native({ prs: [prNode(1, { rollup: "SUCCESS" })] }))).toBe(
      "ready_for_review",
    );
    expect(categoryOf(native({ prs: [prNode(1, { rollup: "PENDING", isDraft: true })] }))).toBe(
      "in_progress",
    );
    expect(categoryOf(native({ prs: [prNode(1, { reviewDecision: "CHANGES_REQUESTED" })] }))).toBe(
      "in_progress",
    );
  });

  it("precedência: pronto-revisao com CI falhando vira ci_failed; escalonado vence o CI", () => {
    expect(
      categoryOf(fabrica({ prs: [prNode(1, { labels: ["pronto-revisao"], rollup: "FAILURE" })] })),
    ).toBe("ci_failed");
    expect(
      categoryOf(fabrica({ prs: [prNode(1, { labels: ["escalonado"], rollup: "FAILURE" })] })),
    ).toBe("escalated");
    expect(
      categoryOf(fabrica({ prs: [prNode(1, { labels: ["em-andamento"], isDraft: false })] })),
    ).toBe("ready_for_review");
  });
});

describe("classifyAttention: branch padrão (CA7)", () => {
  it("rollup FAILURE gera item de repositório com link para os checks", () => {
    const { items } = classify([native({ branchRollup: "FAILURE" })]);
    expect(items).toEqual([
      expect.objectContaining({
        kind: "repo",
        number: null,
        category: "ci_failed",
        title: "CI falhou na main",
        url: "https://github.com/dono/app/commit/abc123/checks",
      }),
    ]);
  });

  it.each(["SUCCESS", "PENDING", null])("rollup %s não gera item", (state) => {
    expect(classify([native({ branchRollup: state })]).items).toEqual([]);
  });
});

describe("classifyAttention: concluídos (CA8)", () => {
  it("só issues COMPLETED e PRs mergeados dentro de 7 dias", () => {
    const closed = (number: number, hours: number, stateReason: string) => ({
      number,
      title: `Fechada ${number}`,
      url: `https://github.com/dono/app/issues/${number}`,
      closedAt: hoursAgo(hours),
      stateReason,
    });
    const merged = (number: number, hours: number) => ({
      number,
      title: `Mergeado ${number}`,
      url: `https://github.com/dono/app/pull/${number}`,
      mergedAt: hoursAgo(hours),
    });
    const { items } = classify([
      native({
        closed: [
          closed(1, 2, "COMPLETED"),
          closed(2, 3, "NOT_PLANNED"),
          closed(3, 24 * 8, "COMPLETED"),
        ],
        merged: [merged(4, 1), merged(5, 24 * 7 + 1)],
      }),
    ]);
    expect(items.map((item) => [item.kind, item.number, item.category])).toEqual([
      ["pr", 4, "done"],
      ["issue", 1, "done"],
    ]);
  });
});

describe("classifyAttention: retrato", () => {
  it("ordena por categoria e, dentro dela, o mais recente primeiro", () => {
    const { items } = classify([
      fabrica({
        issues: [
          issueNode(1, { labels: ["agente"], updatedAt: hoursAgo(1) }),
          issueNode(2, { labels: ["spec-pronta"], updatedAt: hoursAgo(5) }),
          issueNode(3, { labels: ["spec-pronta"], updatedAt: hoursAgo(2) }),
        ],
      }),
    ]);
    expect(items.map((item) => item.number)).toEqual([3, 2, 1]);
  });

  it("link fora de https://github.com/ nunca chega ao retrato", () => {
    const issue = { ...issueNode(1, { assignees: ["eu"] }), url: "javascript:alert(1)" };
    expect(classify([native({ issues: [issue] })]).items).toEqual([]);
  });

  it("marca o repositório cortado e devolve o título como veio", () => {
    const issue = { ...issueNode(1, { assignees: ["eu"] }), title: "<b>negrito</b>" };
    const { repos, items } = classify([native({ issues: [issue], issuesTotal: 80 })]);
    expect(repos[0]).toEqual({
      fullName: "dono/app",
      url: "https://github.com/dono/app",
      convention: "native",
      status: "ok",
      archived: false,
      truncated: true,
    });
    expect(items[0].title).toBe("<b>negrito</b>");
    expect(items[0].id).toBe("dono/app#issue-1");
  });
});
