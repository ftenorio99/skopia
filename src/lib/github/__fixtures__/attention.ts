// Respostas GraphQL de exemplo para os testes da Central de Atenção (SPEC-84).

export const FIXTURE_NOW = Date.UTC(2026, 11, 10, 12, 0, 0);

export function hoursAgo(hours: number): string {
  return new Date(FIXTURE_NOW - hours * 60 * 60 * 1000).toISOString();
}

type Node = Record<string, unknown>;

export function issueNode(
  number: number,
  options: { labels?: string[]; assignees?: string[]; updatedAt?: string; repo?: string } = {},
): Node {
  const repo = options.repo ?? "dono/app";
  return {
    number,
    title: `Issue ${number}`,
    url: `https://github.com/${repo}/issues/${number}`,
    updatedAt: options.updatedAt ?? hoursAgo(number),
    labels: { nodes: (options.labels ?? []).map((name) => ({ name })) },
    assignees: { nodes: (options.assignees ?? []).map((login) => ({ login })) },
  };
}

export function prNode(
  number: number,
  options: {
    labels?: string[];
    isDraft?: boolean;
    reviewDecision?: string | null;
    rollup?: string | null;
    updatedAt?: string;
    repo?: string;
  } = {},
): Node {
  const repo = options.repo ?? "dono/app";
  return {
    number,
    title: `PR ${number}`,
    url: `https://github.com/${repo}/pull/${number}`,
    updatedAt: options.updatedAt ?? hoursAgo(number),
    isDraft: options.isDraft ?? false,
    reviewDecision: options.reviewDecision ?? null,
    labels: { nodes: (options.labels ?? []).map((name) => ({ name })) },
    commits: {
      nodes: [
        {
          commit: {
            statusCheckRollup:
              options.rollup === null || options.rollup === undefined
                ? null
                : { state: options.rollup },
          },
        },
      ],
    },
  };
}

export const FABRICA_REPO_LABELS = [
  "agente",
  "precisa-info",
  "spec-pronta",
  "spec-aprovada",
  "em-andamento",
  "pronto-revisao",
  "escalonado",
  "acao-externa",
];

export function repoNode(
  fullName: string,
  options: {
    labels?: string[];
    issues?: Node[];
    prs?: Node[];
    closed?: Node[];
    merged?: Node[];
    branchRollup?: string | null;
    issuesTotal?: number;
    prsTotal?: number;
    archived?: boolean;
  } = {},
): Node {
  const issues = options.issues ?? [];
  const prs = options.prs ?? [];
  return {
    nameWithOwner: fullName,
    url: `https://github.com/${fullName}`,
    isArchived: options.archived ?? false,
    labels: { nodes: (options.labels ?? []).map((name) => ({ name })) },
    defaultBranchRef: {
      name: "main",
      target: {
        url: `https://github.com/${fullName}/commit/abc123`,
        statusCheckRollup:
          options.branchRollup === null || options.branchRollup === undefined
            ? null
            : { state: options.branchRollup },
      },
    },
    openIssues: { totalCount: options.issuesTotal ?? issues.length, nodes: issues },
    openPullRequests: { totalCount: options.prsTotal ?? prs.length, nodes: prs },
    closedIssues: { nodes: options.closed ?? [] },
    mergedPullRequests: { nodes: options.merged ?? [] },
  };
}

export function graphqlData(repos: (Node | null)[], viewer = "eu"): Node {
  const data: Node = {
    viewer: { login: viewer },
    rateLimit: { cost: 1, remaining: 4999, resetAt: hoursAgo(-1) },
  };
  repos.forEach((repo, index) => {
    data[`r${index}`] = repo;
  });
  return data;
}
