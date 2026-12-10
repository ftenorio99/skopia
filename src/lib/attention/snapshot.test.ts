// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import {
  FABRICA_REPO_LABELS,
  FIXTURE_NOW,
  graphqlData,
  issueNode,
  prNode,
  repoNode,
} from "@/lib/github/__fixtures__/attention";
import { GitHubError } from "@/lib/github/errors";

import { getAttentionSnapshot } from "./snapshot";

const ENV = { GITHUB_READ_TOKEN: "token-de-teste", GITHUB_API_URL: "http://github.test" };

describe("getAttentionSnapshot", () => {
  it("monta o retrato com uma chamada só", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: graphqlData([
          repoNode("dono/fabrica", {
            labels: FABRICA_REPO_LABELS,
            issues: [issueNode(7, { repo: "dono/fabrica", labels: ["spec-pronta"] })],
          }),
          null,
          repoNode("dono/outro", { prs: [prNode(3, { repo: "dono/outro", rollup: "FAILURE" })] }),
        ]),
        errors: [{ type: "NOT_FOUND", path: ["r1"] }],
      }),
    );

    const snapshot = await getAttentionSnapshot(["dono/fabrica", "dono/sumiu", "dono/outro"], {
      env: ENV,
      fetch: fetchMock as unknown as typeof fetch,
      now: () => FIXTURE_NOW,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(snapshot.fetchedAt).toBe(new Date(FIXTURE_NOW).toISOString());
    expect(snapshot.viewer).toBe("eu");
    expect(snapshot.repos.map((repo) => [repo.fullName, repo.status, repo.convention])).toEqual([
      ["dono/fabrica", "ok", "fabrica"],
      ["dono/sumiu", "not_found", "native"],
      ["dono/outro", "ok", "native"],
    ]);
    expect(snapshot.items.map((item) => [item.repo, item.number, item.category])).toEqual([
      ["dono/outro", 3, "ci_failed"],
      ["dono/fabrica", 7, "spec_awaiting_approval"],
    ]);
    expect(snapshot.rateLimit?.remaining).toBe(4999);
  });

  it("sem token, not_configured sem chamar o GitHub (CA1)", async () => {
    const fetchMock = vi.fn();
    await expect(
      getAttentionSnapshot(["dono/app"], { env: {}, fetch: fetchMock as unknown as typeof fetch }),
    ).rejects.toMatchObject({ code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lista inválida antes de tudo (CA3)", async () => {
    await expect(getAttentionSnapshot(["inválido"], { env: ENV })).rejects.toBeInstanceOf(
      GitHubError,
    );
  });
});
