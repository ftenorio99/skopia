import "server-only";

import { GitHubError } from "./errors";

export const DEFAULT_GITHUB_API_URL = "https://api.github.com";

export type GitHubConfig = { apiUrl: string; token: string };

/** Variáveis de ambiente (o `process.env` ou um objeto montado nos testes). */
export type GitHubEnv = Record<string, string | undefined>;

// Lida a cada chamada, nunca na importação: o build e os testes rodam sem as variáveis
// (ADR 0006). `GITHUB_READ_TOKEN`, e não `GITHUB_TOKEN`, para não colidir com o token que o
// GitHub Actions injeta no CI.
export function readGitHubConfig(env: GitHubEnv = process.env): GitHubConfig {
  const token = env.GITHUB_READ_TOKEN?.trim() ?? "";
  if (!token) {
    throw new GitHubError("not_configured", { hint: "Defina GITHUB_READ_TOKEN." });
  }

  const raw = env.GITHUB_API_URL?.trim() || DEFAULT_GITHUB_API_URL;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new GitHubError("not_configured", {
      hint: "GITHUB_API_URL precisa ser uma URL http: ou https:.",
    });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new GitHubError("not_configured", {
      hint: "GITHUB_API_URL precisa ser uma URL http: ou https:.",
    });
  }

  return { apiUrl: raw.replace(/\/$/, ""), token };
}
