// Acesso dos testes ao GitHub falso (e2e/fake-github.ts), sem rede externa (SPEC-85).

export const GITHUB_PORT = 3105;
export const GITHUB_API_URL = `http://127.0.0.1:${GITHUB_PORT}`;
export const GITHUB_TOKEN = "github-token-e2e";

type Node = Record<string, unknown>;

export type GitHubState = {
  viewer?: string;
  /** Chave em minúsculas (`dono/nome`); "forbidden" simula repositório sem acesso. */
  repos?: Record<string, Node | "forbidden">;
  status?: number | null;
  retryAfter?: number | null;
  remaining?: number;
  /** Repositórios que o token enxerga (SPEC-91), na ordem do push. */
  tokenRepos?: TokenRepo[];
};

export type TokenRepo = {
  nameWithOwner: string;
  isPrivate: boolean;
  isArchived: boolean;
  pushedAt: string;
};

export function tokenRepo(
  nameWithOwner: string,
  options: { isPrivate?: boolean; isArchived?: boolean; hours?: number } = {},
): TokenRepo {
  return {
    nameWithOwner,
    isPrivate: options.isPrivate ?? false,
    isArchived: options.isArchived ?? false,
    pushedAt: new Date(Date.now() - (options.hours ?? 1) * 3_600_000).toISOString(),
  };
}

export type GitHubCall = { authorization: string | null; repos: string[]; mutation: boolean };

async function control(path: string, init?: RequestInit) {
  const response = await fetch(`${GITHUB_API_URL}/__control/${path}`, init);
  if (!response.ok) throw new Error(`GitHub falso: ${path} respondeu ${response.status}`);
  return response;
}

export async function setGitHubState(state: GitHubState) {
  await control("state", { method: "POST", body: JSON.stringify(state) });
}

export async function githubCalls(): Promise<GitHubCall[]> {
  return (await control("calls")).json() as Promise<GitHubCall[]>;
}

export async function githubTokenCalls(): Promise<number> {
  return ((await (await control("token-calls")).json()) as { count: number }).count;
}

export async function resetGitHub() {
  await control("reset", { method: "POST" });
}

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const labels = (names: string[] = []) => ({ nodes: names.map((name) => ({ name })) });

export const FABRICA_LABELS = ["agente", "precisa-info", "spec-pronta", "spec-aprovada"];

export function issue(
  repo: string,
  number: number,
  title: string,
  options: { labels?: string[]; assignees?: string[]; hours?: number } = {},
): Node {
  return {
    number,
    title,
    url: `https://github.com/${repo}/issues/${number}`,
    updatedAt: hoursAgo(options.hours ?? 1),
    labels: labels(options.labels),
    assignees: { nodes: (options.assignees ?? []).map((login) => ({ login })) },
  };
}

export function pullRequest(
  repo: string,
  number: number,
  title: string,
  options: { labels?: string[]; isDraft?: boolean; rollup?: string | null; hours?: number } = {},
): Node {
  return {
    number,
    title,
    url: `https://github.com/${repo}/pull/${number}`,
    updatedAt: hoursAgo(options.hours ?? 1),
    isDraft: options.isDraft ?? false,
    reviewDecision: null,
    labels: labels(options.labels),
    commits: {
      nodes: [{ commit: { statusCheckRollup: options.rollup ? { state: options.rollup } : null } }],
    },
  };
}

export function repository(
  fullName: string,
  options: {
    labels?: string[];
    issues?: Node[];
    pullRequests?: Node[];
    branchRollup?: string | null;
    merged?: { number: number; title: string; hours: number }[];
  } = {},
): Node {
  return {
    nameWithOwner: fullName,
    url: `https://github.com/${fullName}`,
    isArchived: false,
    labels: labels(options.labels),
    defaultBranchRef: {
      name: "main",
      target: {
        url: `https://github.com/${fullName}/commit/abc1234`,
        statusCheckRollup: options.branchRollup ? { state: options.branchRollup } : null,
      },
    },
    openIssues: { totalCount: options.issues?.length ?? 0, nodes: options.issues ?? [] },
    openPullRequests: {
      totalCount: options.pullRequests?.length ?? 0,
      nodes: options.pullRequests ?? [],
    },
    closedIssues: { nodes: [] },
    mergedPullRequests: {
      nodes: (options.merged ?? []).map((pr) => ({
        number: pr.number,
        title: pr.title,
        url: `https://github.com/${fullName}/pull/${pr.number}`,
        mergedAt: hoursAgo(pr.hours),
      })),
    },
  };
}
