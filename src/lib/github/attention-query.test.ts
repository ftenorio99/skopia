// @vitest-environment node
import { describe, expect, it } from "vitest";

import { FIXTURE_NOW, graphqlData, issueNode, prNode, repoNode } from "./__fixtures__/attention";
import {
  MAX_REPOS,
  buildAttentionQuery,
  parseAttentionResult,
  parseRepoRefs,
} from "./attention-query";
import { GitHubError } from "./errors";

function codeOf(fn: () => unknown): string | null {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(GitHubError);
    return (error as GitHubError).code;
  }
  return null;
}

describe("parseRepoRefs", () => {
  it("separa dono e nome", () => {
    expect(parseRepoRefs(["ftenorio99/skopia", "a-b/c.d_e"])).toEqual([
      { owner: "ftenorio99", name: "skopia", fullName: "ftenorio99/skopia" },
      { owner: "a-b", name: "c.d_e", fullName: "a-b/c.d_e" },
    ]);
  });

  it("mais de 10 ou formato inválido é invalid_request (CA3)", () => {
    const eleven = Array.from({ length: MAX_REPOS + 1 }, (_, i) => `dono/r${i}`);
    expect(codeOf(() => parseRepoRefs(eleven))).toBe("invalid_request");
    for (const bad of [
      "dono",
      "dono/",
      "/nome",
      "dono/nome/extra",
      "dono/..",
      "-dono/x",
      "do no/x",
    ]) {
      expect(codeOf(() => parseRepoRefs([bad]))).toBe("invalid_request");
    }
  });
});

describe("buildAttentionQuery", () => {
  it("um alias por repositório, só consulta, com a janela de 7 dias (CA2)", () => {
    const refs = parseRepoRefs(["a/b", "c/d"]);
    const { text, variables } = buildAttentionQuery(refs, FIXTURE_NOW);
    expect(text.startsWith("query AttentionSnapshot(")).toBe(true);
    expect(text).not.toMatch(/mutation|subscription/i);
    expect(text).toContain("r0: repository(owner: $o0, name: $n0)");
    expect(text).toContain("r1: repository(owner: $o1, name: $n1)");
    expect(text).not.toContain("r2:");
    expect(variables).toEqual({
      since: new Date(FIXTURE_NOW - 7 * 24 * 60 * 60 * 1000).toISOString(),
      o0: "a",
      n0: "b",
      o1: "c",
      n1: "d",
    });
  });
});

describe("parseAttentionResult", () => {
  it("repositório NOT_FOUND no meio não derruba os outros (CA4)", () => {
    const refs = parseRepoRefs(["dono/a", "dono/sumiu", "dono/c"]);
    const raw = parseAttentionResult(
      {
        data: graphqlData([
          repoNode("dono/a", { issues: [issueNode(1, { repo: "dono/a", assignees: ["eu"] })] }),
          null,
          repoNode("dono/c", { prs: [prNode(2, { repo: "dono/c" })] }),
        ]),
        errors: [{ type: "NOT_FOUND", path: ["r1"] }],
      },
      refs,
    );
    expect(raw.repos.map((repo) => [repo.fullName, repo.status])).toEqual([
      ["dono/a", "ok"],
      ["dono/sumiu", "not_found"],
      ["dono/c", "ok"],
    ]);
    expect(raw.repos[0].openIssues.nodes).toHaveLength(1);
    expect(raw.repos[2].openPullRequests.nodes[0].rollup).toBeNull();
    expect(raw.viewer).toBe("eu");
    expect(raw.rateLimit?.remaining).toBe(4999);
  });

  it("repositório nulo com outro erro vira forbidden", () => {
    const raw = parseAttentionResult(
      { data: graphqlData([null]), errors: [{ type: "FORBIDDEN", path: ["r0"] }] },
      parseRepoRefs(["org/privado"]),
    );
    expect(raw.repos[0].status).toBe("forbidden");
  });

  it("fora do contrato é invalid_response", () => {
    const refs = parseRepoRefs(["dono/a"]);
    expect(
      codeOf(() => parseAttentionResult({ data: graphqlData([null]), errors: [] }, refs)),
    ).toBe("invalid_response");
    const broken = repoNode("dono/a", { issues: [{ number: "1" }] });
    expect(
      codeOf(() => parseAttentionResult({ data: graphqlData([broken]), errors: [] }, refs)),
    ).toBe("invalid_response");
  });
});
