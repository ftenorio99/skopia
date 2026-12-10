// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { GitHubError } from "./errors";
import {
  MAX_TOKEN_REPOSITORIES,
  TOKEN_REPOSITORIES_QUERY,
  getTokenRepositories,
  parseTokenRepositories,
} from "./repositories-query";

const node = (nameWithOwner: string, fields: Record<string, unknown> = {}) => ({
  nameWithOwner,
  isPrivate: false,
  isArchived: false,
  pushedAt: "2026-12-10T09:00:00Z",
  ...fields,
});

const result = (nodes: unknown[], totalCount = nodes.length) => ({
  data: { viewer: { repositories: { totalCount, nodes } } },
  errors: [],
});

describe("parseTokenRepositories", () => {
  it("lê nome, privado, arquivado e push, e descarta nomes fora do formato", () => {
    expect(
      parseTokenRepositories(
        result([
          node("ftenorio99/skopia", { isPrivate: true }),
          node("ftenorio99/velho", { isArchived: true, pushedAt: null }),
          node("<script>/x"),
          { nada: 1 },
        ]),
      ),
    ).toEqual({
      repos: [
        {
          fullName: "ftenorio99/skopia",
          private: true,
          archived: false,
          pushedAt: "2026-12-10T09:00:00Z",
        },
        { fullName: "ftenorio99/velho", private: false, archived: true, pushedAt: null },
      ],
      truncated: false,
    });
  });

  it("marca a lista cortada quando o total passa do que veio", () => {
    expect(parseTokenRepositories(result([node("a/b")], 150)).truncated).toBe(true);
  });

  it("estrutura inesperada é invalid_response", () => {
    expect(() => parseTokenRepositories({ data: {}, errors: [] })).toThrow(GitHubError);
  });
});

describe("getTokenRepositories", () => {
  it("faz uma consulta só de leitura com o token do servidor", async () => {
    const fetch = vi.fn(async () => Response.json(result([node("a/b")])));
    const list = await getTokenRepositories({
      env: { GITHUB_READ_TOKEN: "token-x", GITHUB_API_URL: "https://api.example.test" },
      fetch: fetch as unknown as typeof globalThis.fetch,
    });
    expect(list.repos.map((repo) => repo.fullName)).toEqual(["a/b"]);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.example.test/graphql");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer token-x");
    const body = JSON.parse(String(init.body));
    expect(body.query).toBe(TOKEN_REPOSITORIES_QUERY);
    expect(body.query).not.toMatch(/mutation/);
    expect(body.variables).toEqual({ first: MAX_TOKEN_REPOSITORIES });
  });

  it("sem token é not_configured, sem chamar o GitHub", async () => {
    const fetch = vi.fn();
    await expect(
      getTokenRepositories({ env: {}, fetch: fetch as unknown as typeof globalThis.fetch }),
    ).rejects.toMatchObject({ code: "not_configured" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
