import "server-only";

import type { GitHubQueryResult } from "./client";
import { GitHubError } from "./errors";

// Consulta GraphQL da Central de Atenção (SPEC-84): um alias por repositório, só leitura.

export const MAX_REPOS = 10;
export const OPEN_ISSUES_LIMIT = 50;
export const OPEN_PULL_REQUESTS_LIMIT = 30;
export const RECENT_LIMIT = 10;
export const DONE_WINDOW_DAYS = 7;

// Regras de nome do GitHub: dono com letras, números e hífen (até 39); repositório com
// letras, números, `.`, `_` e `-` (até 100), nunca `.` ou `..`.
const REPO_PATTERN = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100})$/;

export type RepoRef = { owner: string; name: string; fullName: string };

export type RollupState = "SUCCESS" | "FAILURE" | "ERROR" | "PENDING" | "EXPECTED" | null;

export type RawIssue = {
  number: number;
  title: string;
  url: string;
  updatedAt: string;
  labels: string[];
  assignees: string[];
};

export type RawPullRequest = {
  number: number;
  title: string;
  url: string;
  updatedAt: string;
  labels: string[];
  isDraft: boolean;
  reviewDecision: string | null;
  rollup: RollupState;
};

export type RawClosedIssue = {
  number: number;
  title: string;
  url: string;
  closedAt: string;
  stateReason: string | null;
};

export type RawMergedPullRequest = { number: number; title: string; url: string; mergedAt: string };

export type RawRepo = {
  requested: string;
  status: "ok" | "not_found" | "forbidden";
  fullName: string;
  url: string;
  archived: boolean;
  labels: string[];
  defaultBranch: { name: string; commitUrl: string | null; rollup: RollupState } | null;
  openIssues: { totalCount: number; nodes: RawIssue[] };
  openPullRequests: { totalCount: number; nodes: RawPullRequest[] };
  closedIssues: RawClosedIssue[];
  mergedPullRequests: RawMergedPullRequest[];
};

export type RawAttention = {
  viewer: string | null;
  rateLimit: { remaining: number; resetAt: string } | null;
  repos: RawRepo[];
};

/** Valida a lista antes de chamar: um erro de programação não gasta o limite do GitHub. */
export function parseRepoRefs(repos: readonly string[]): RepoRef[] {
  if (!Array.isArray(repos) || repos.length > MAX_REPOS) {
    throw new GitHubError("invalid_request", { hint: `No máximo ${MAX_REPOS} repositórios.` });
  }
  return repos.map((value) => {
    const match = typeof value === "string" ? REPO_PATTERN.exec(value) : null;
    if (!match || match[2] === "." || match[2] === "..") {
      throw new GitHubError("invalid_request", { hint: "Repositórios no formato dono/nome." });
    }
    return { owner: match[1], name: match[2], fullName: `${match[1]}/${match[2]}` };
  });
}

const LABELS = "labels(first: 20) { nodes { name } }";

function repoFields(): string {
  return `nameWithOwner url isArchived
    labels(first: 100) { nodes { name } }
    defaultBranchRef { name target { ... on Commit { url statusCheckRollup { state } } } }
    openIssues: issues(states: OPEN, first: ${OPEN_ISSUES_LIMIT}, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes { number title url updatedAt ${LABELS} assignees(first: 10) { nodes { login } } }
    }
    openPullRequests: pullRequests(states: OPEN, first: ${OPEN_PULL_REQUESTS_LIMIT}, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        number title url updatedAt isDraft reviewDecision ${LABELS}
        commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      }
    }
    closedIssues: issues(states: CLOSED, first: ${RECENT_LIMIT}, orderBy: { field: UPDATED_AT, direction: DESC }, filterBy: { since: $since }) {
      nodes { number title url closedAt stateReason }
    }
    mergedPullRequests: pullRequests(states: MERGED, first: ${RECENT_LIMIT}, orderBy: { field: UPDATED_AT, direction: DESC }) {
      nodes { number title url mergedAt }
    }`;
}

/** Texto e variáveis da consulta, com o alias `r<i>` para cada repositório. */
export function buildAttentionQuery(
  refs: readonly RepoRef[],
  now: number,
): { text: string; variables: Record<string, unknown> } {
  const since = new Date(now - DONE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const params = ["$since: DateTime!"];
  const variables: Record<string, unknown> = { since };
  const blocks: string[] = [];
  refs.forEach((ref, index) => {
    params.push(`$o${index}: String!`, `$n${index}: String!`);
    variables[`o${index}`] = ref.owner;
    variables[`n${index}`] = ref.name;
    blocks.push(`r${index}: repository(owner: $o${index}, name: $n${index}) { ${repoFields()} }`);
  });
  const text = `query AttentionSnapshot(${params.join(", ")}) {
  viewer { login }
  rateLimit { cost remaining resetAt }
  ${blocks.join("\n  ")}
}`;
  return { text, variables };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalid(): GitHubError {
  return new GitHubError("invalid_response");
}

function str(value: unknown): string {
  if (typeof value !== "string") throw invalid();
  return value;
}

function optStr(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function int(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value)) throw invalid();
  return value;
}

function nodes(connection: unknown): unknown[] {
  if (connection === null || connection === undefined) return [];
  if (!isRecord(connection)) throw invalid();
  if (connection.nodes === null || connection.nodes === undefined) return [];
  if (!Array.isArray(connection.nodes)) throw invalid();
  return connection.nodes.filter((node) => node !== null);
}

function totalCount(connection: unknown, fallback: number): number {
  return isRecord(connection) && typeof connection.totalCount === "number"
    ? connection.totalCount
    : fallback;
}

function names(connection: unknown, field: "name" | "login"): string[] {
  return nodes(connection)
    .map((node) => (isRecord(node) ? node[field] : null))
    .filter((value): value is string => typeof value === "string");
}

const ROLLUP_STATES = new Set(["SUCCESS", "FAILURE", "ERROR", "PENDING", "EXPECTED"]);

function rollup(value: unknown): RollupState {
  if (!isRecord(value)) return null;
  const state = value.state;
  return typeof state === "string" && ROLLUP_STATES.has(state) ? (state as RollupState) : null;
}

function parseIssue(node: unknown): RawIssue {
  if (!isRecord(node)) throw invalid();
  return {
    number: int(node.number),
    title: str(node.title),
    url: str(node.url),
    updatedAt: str(node.updatedAt),
    labels: names(node.labels, "name"),
    assignees: names(node.assignees, "login"),
  };
}

function parsePullRequest(node: unknown): RawPullRequest {
  if (!isRecord(node)) throw invalid();
  const lastCommit = nodes(node.commits)[0];
  return {
    number: int(node.number),
    title: str(node.title),
    url: str(node.url),
    updatedAt: str(node.updatedAt),
    labels: names(node.labels, "name"),
    isDraft: node.isDraft === true,
    reviewDecision: optStr(node.reviewDecision),
    rollup:
      isRecord(lastCommit) && isRecord(lastCommit.commit)
        ? rollup(lastCommit.commit.statusCheckRollup)
        : null,
  };
}

function parseClosedIssue(node: unknown): RawClosedIssue | null {
  if (!isRecord(node)) throw invalid();
  const closedAt = optStr(node.closedAt);
  if (closedAt === null) return null;
  return {
    number: int(node.number),
    title: str(node.title),
    url: str(node.url),
    closedAt,
    stateReason: optStr(node.stateReason),
  };
}

function parseMergedPullRequest(node: unknown): RawMergedPullRequest | null {
  if (!isRecord(node)) throw invalid();
  const mergedAt = optStr(node.mergedAt);
  if (mergedAt === null) return null;
  return { number: int(node.number), title: str(node.title), url: str(node.url), mergedAt };
}

function parseDefaultBranch(value: unknown): RawRepo["defaultBranch"] {
  if (!isRecord(value) || typeof value.name !== "string") return null;
  const target = isRecord(value.target) ? value.target : {};
  return {
    name: value.name,
    commitUrl: optStr(target.url),
    rollup: rollup(target.statusCheckRollup),
  };
}

function emptyRepo(ref: RepoRef, status: "not_found" | "forbidden"): RawRepo {
  return {
    requested: ref.fullName,
    status,
    fullName: ref.fullName,
    url: `https://github.com/${ref.fullName}`,
    archived: false,
    labels: [],
    defaultBranch: null,
    openIssues: { totalCount: 0, nodes: [] },
    openPullRequests: { totalCount: 0, nodes: [] },
    closedIssues: [],
    mergedPullRequests: [],
  };
}

/**
 * Lê a resposta por repositório. Um repositório que o GitHub não acha ou que o token não
 * alcança sai vazio com o status, sem derrubar os outros; o resto fora do contrato é
 * `invalid_response`.
 */
export function parseAttentionResult(
  result: GitHubQueryResult,
  refs: readonly RepoRef[],
): RawAttention {
  const { data, errors } = result;

  const repos = refs.map((ref, index): RawRepo => {
    const alias = `r${index}`;
    const node = data[alias];
    if (!isRecord(node)) {
      const error = errors.find((item) => item.path[0] === alias);
      if (node !== null && node !== undefined) throw invalid();
      if (!error) throw invalid();
      return emptyRepo(ref, error.type === "NOT_FOUND" ? "not_found" : "forbidden");
    }

    const openIssueNodes = nodes(node.openIssues).map(parseIssue);
    const openPullRequestNodes = nodes(node.openPullRequests).map(parsePullRequest);
    return {
      requested: ref.fullName,
      status: "ok",
      fullName: str(node.nameWithOwner),
      url: str(node.url),
      archived: node.isArchived === true,
      labels: names(node.labels, "name"),
      defaultBranch: parseDefaultBranch(node.defaultBranchRef),
      openIssues: {
        totalCount: totalCount(node.openIssues, openIssueNodes.length),
        nodes: openIssueNodes,
      },
      openPullRequests: {
        totalCount: totalCount(node.openPullRequests, openPullRequestNodes.length),
        nodes: openPullRequestNodes,
      },
      closedIssues: nodes(node.closedIssues)
        .map(parseClosedIssue)
        .filter((item): item is RawClosedIssue => item !== null),
      mergedPullRequests: nodes(node.mergedPullRequests)
        .map(parseMergedPullRequest)
        .filter((item): item is RawMergedPullRequest => item !== null),
    };
  });

  const viewer = isRecord(data.viewer) ? optStr(data.viewer.login) : null;
  const rate = isRecord(data.rateLimit) ? data.rateLimit : null;
  const rateLimit =
    rate && typeof rate.remaining === "number" && typeof rate.resetAt === "string"
      ? { remaining: rate.remaining, resetAt: rate.resetAt }
      : null;

  return { viewer, rateLimit, repos };
}
