import "server-only";

import {
  parseAttentionResult,
  buildAttentionQuery,
  parseRepoRefs,
} from "@/lib/github/attention-query";
import { createGitHubClient, type GitHubClientOptions } from "@/lib/github/client";
import { readGitHubConfig, type GitHubEnv } from "@/lib/github/config";

import { classifyAttention } from "./classify";
import type { AttentionSnapshot } from "./types";

export type AttentionSnapshotOptions = {
  signal?: AbortSignal;
  /** Relógio injetável para os testes. Padrão: `Date.now`. */
  now?: () => number;
  env?: GitHubEnv;
  fetch?: GitHubClientOptions["fetch"];
};

/**
 * Retrato da Central de Atenção para até 10 repositórios `dono/nome` (SPEC-84): uma consulta
 * GraphQL só de leitura, classificada no servidor. Lança `GitHubError` nas falhas da chamada.
 */
export async function getAttentionSnapshot(
  repos: readonly string[],
  options: AttentionSnapshotOptions = {},
): Promise<AttentionSnapshot> {
  const refs = parseRepoRefs(repos);
  const now = options.now ?? Date.now;
  const config = readGitHubConfig(options.env);
  const client = createGitHubClient({ ...config, fetch: options.fetch, now });

  const { text, variables } = buildAttentionQuery(refs, now());
  const result = await client.query(text, variables, { signal: options.signal });
  const raw = parseAttentionResult(result, refs);
  const fetchedAt = now();
  const { repos: classifiedRepos, items } = classifyAttention(raw, fetchedAt);

  return {
    fetchedAt: new Date(fetchedAt).toISOString(),
    viewer: raw.viewer,
    repos: classifiedRepos,
    items,
    rateLimit: raw.rateLimit,
  };
}
