// @vitest-environment node
import { describe, expect, it } from "vitest";

import { DEFAULT_GITHUB_API_URL, readGitHubConfig } from "./config";
import { GitHubError } from "./errors";

const TOKEN = "github-token-de-teste";

function codeOf(fn: () => unknown): string | null {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(GitHubError);
    expect((error as GitHubError).message).not.toContain(TOKEN);
    return (error as GitHubError).code;
  }
  return null;
}

describe("readGitHubConfig", () => {
  it("usa a API pública quando GITHUB_API_URL está vazia", () => {
    expect(readGitHubConfig({ GITHUB_READ_TOKEN: ` ${TOKEN} ` })).toEqual({
      apiUrl: DEFAULT_GITHUB_API_URL,
      token: TOKEN,
    });
    expect(readGitHubConfig({ GITHUB_READ_TOKEN: TOKEN, GITHUB_API_URL: "  " }).apiUrl).toBe(
      DEFAULT_GITHUB_API_URL,
    );
  });

  it("aceita outra URL, sem a barra final", () => {
    expect(
      readGitHubConfig({ GITHUB_READ_TOKEN: TOKEN, GITHUB_API_URL: "http://127.0.0.1:4010/" }),
    ).toEqual({ apiUrl: "http://127.0.0.1:4010", token: TOKEN });
  });

  it("sem token, não configurado (CA1)", () => {
    expect(codeOf(() => readGitHubConfig({}))).toBe("not_configured");
    expect(codeOf(() => readGitHubConfig({ GITHUB_READ_TOKEN: "   " }))).toBe("not_configured");
  });

  it("URL inválida ou fora de http(s), não configurado", () => {
    expect(
      codeOf(() => readGitHubConfig({ GITHUB_READ_TOKEN: TOKEN, GITHUB_API_URL: "não é url" })),
    ).toBe("not_configured");
    expect(
      codeOf(() => readGitHubConfig({ GITHUB_READ_TOKEN: TOKEN, GITHUB_API_URL: "ftp://x.test" })),
    ).toBe("not_configured");
  });

  it("lê o process.env na chamada, não na importação", () => {
    const before = process.env.GITHUB_READ_TOKEN;
    delete process.env.GITHUB_READ_TOKEN;
    try {
      expect(codeOf(() => readGitHubConfig())).toBe("not_configured");
      process.env.GITHUB_READ_TOKEN = TOKEN;
      expect(readGitHubConfig().token).toBe(TOKEN);
    } finally {
      if (before === undefined) delete process.env.GITHUB_READ_TOKEN;
      else process.env.GITHUB_READ_TOKEN = before;
    }
  });
});
