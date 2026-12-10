import "server-only";

import { createGitHubClient, type GitHubClientOptions, type GitHubQueryResult } from "./client";
import { readGitHubConfig, type GitHubEnv } from "./config";
import { GitHubError } from "./errors";

// Repositórios que o token de leitura enxerga, para a escolha em /settings (SPEC-91). Com
// token fine-grained, `viewer.repositories` se limita aos repositórios dados ao token.

/** Quantos repositórios a lista traz no máximo (os de push mais recente). */
export const MAX_TOKEN_REPOSITORIES = 100;

export type TokenRepository = {
  fullName: string;
  private: boolean;
  archived: boolean;
  /** Último push, ISO 8601, ou `null` num repositório vazio. */
  pushedAt: string | null;
};

export type TokenRepositories = { repos: TokenRepository[]; truncated: boolean };

export const TOKEN_REPOSITORIES_QUERY = `query TokenRepositories($first: Int!) {
  viewer {
    repositories(
      first: $first
      affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      totalCount
      nodes { nameWithOwner isPrivate isArchived pushedAt }
    }
  }
}`;

const FULL_NAME = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Lê a resposta; nome fora do formato `dono/nome` é descartado, estrutura errada é erro. */
export function parseTokenRepositories(result: GitHubQueryResult): TokenRepositories {
  const viewer = result.data.viewer;
  const connection = isRecord(viewer) ? viewer.repositories : undefined;
  if (!isRecord(connection) || !Array.isArray(connection.nodes)) {
    throw new GitHubError("invalid_response");
  }
  const repos: TokenRepository[] = [];
  for (const node of connection.nodes) {
    if (!isRecord(node) || typeof node.nameWithOwner !== "string") continue;
    if (!FULL_NAME.test(node.nameWithOwner)) continue;
    repos.push({
      fullName: node.nameWithOwner,
      private: node.isPrivate === true,
      archived: node.isArchived === true,
      pushedAt: typeof node.pushedAt === "string" ? node.pushedAt : null,
    });
  }
  const total = typeof connection.totalCount === "number" ? connection.totalCount : repos.length;
  return { repos, truncated: total > connection.nodes.length };
}

export type TokenRepositoriesOptions = {
  signal?: AbortSignal;
  env?: GitHubEnv;
  fetch?: GitHubClientOptions["fetch"];
};

export async function getTokenRepositories(
  options: TokenRepositoriesOptions = {},
): Promise<TokenRepositories> {
  const config = readGitHubConfig(options.env);
  const client = createGitHubClient({ ...config, fetch: options.fetch });
  const result = await client.query(
    TOKEN_REPOSITORIES_QUERY,
    { first: MAX_TOKEN_REPOSITORIES },
    { signal: options.signal },
  );
  return parseTokenRepositories(result);
}
