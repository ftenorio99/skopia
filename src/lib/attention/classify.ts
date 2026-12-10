import "server-only";

import { DONE_WINDOW_DAYS, type RawAttention, type RawRepo } from "@/lib/github/attention-query";

import {
  ATTENTION_CATEGORIES,
  type AttentionCategory,
  type AttentionConvention,
  type AttentionItem,
  type AttentionRepo,
} from "./types";

// Classificação da Central de Atenção (SPEC-84). Os nomes das labels vêm do `AGENTS.md` da
// Fábrica e só valem num repositório que segue a convenção: nada de presumir labels (PRD, F14).
export const FABRICA_LABELS = {
  escalated: "escalonado",
  externalAction: "acao-externa",
  specReady: "spec-pronta",
  specApproved: "spec-aprovada",
  needsInfo: "precisa-info",
  readyForReview: "pronto-revisao",
  inProgress: "em-andamento",
  agent: "agente",
} as const;

const GITHUB_ORIGIN = "https://github.com/";
const FAILED_ROLLUPS = new Set(["FAILURE", "ERROR"]);
const RANK = new Map<AttentionCategory, number>(
  ATTENTION_CATEGORIES.map((category, index) => [category, index]),
);

/** `fabrica` só com `spec-pronta` e `spec-aprovada` entre as labels do repositório. */
export function detectConvention(repoLabels: readonly string[]): AttentionConvention {
  const labels = new Set(repoLabels);
  return labels.has(FABRICA_LABELS.specReady) && labels.has(FABRICA_LABELS.specApproved)
    ? "fabrica"
    : "native";
}

// A categoria mais urgente entre as que se aplicam, ou `null` se nenhuma.
function mostUrgent(candidates: (AttentionCategory | false)[]): AttentionCategory | null {
  let best: AttentionCategory | null = null;
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (best === null || RANK.get(candidate)! < RANK.get(best)!) best = candidate;
  }
  return best;
}

function fabricaCategories(labels: readonly string[]): (AttentionCategory | false)[] {
  const set = new Set(labels);
  return [
    set.has(FABRICA_LABELS.escalated) && "escalated",
    set.has(FABRICA_LABELS.externalAction) && "external_action",
    set.has(FABRICA_LABELS.specReady) &&
      !set.has(FABRICA_LABELS.specApproved) &&
      "spec_awaiting_approval",
    set.has(FABRICA_LABELS.needsInfo) && "awaiting_info",
    set.has(FABRICA_LABELS.readyForReview) && "ready_for_review",
    (set.has(FABRICA_LABELS.inProgress) ||
      set.has(FABRICA_LABELS.specApproved) ||
      set.has(FABRICA_LABELS.agent)) &&
      "in_progress",
  ];
}

function safeUrl(url: string, fallback: string): string {
  return url.startsWith(GITHUB_ORIGIN) ? url : fallback;
}

function repoUrl(repo: RawRepo): string {
  return safeUrl(repo.url, `${GITHUB_ORIGIN}${repo.fullName}`);
}

function classifyRepo(repo: RawRepo, viewer: string | null, now: number): AttentionItem[] {
  if (repo.status !== "ok") return [];
  const fabrica = detectConvention(repo.labels) === "fabrica";
  const base = repoUrl(repo);
  const items: AttentionItem[] = [];

  const push = (
    kind: AttentionItem["kind"],
    number: number | null,
    title: string,
    url: string,
    updatedAt: string,
    category: AttentionCategory | null,
  ) => {
    if (category === null) return;
    // Link fora do GitHub (ex.: resposta adulterada) nunca chega ao painel.
    if (!url.startsWith(GITHUB_ORIGIN)) return;
    const id = number === null ? `${repo.fullName}#ci` : `${repo.fullName}#${kind}-${number}`;
    items.push({ id, repo: repo.fullName, kind, number, title, url, updatedAt, category });
  };

  for (const issue of repo.openIssues.nodes) {
    const assigned = viewer !== null && issue.assignees.includes(viewer);
    push(
      "issue",
      issue.number,
      issue.title,
      issue.url,
      issue.updatedAt,
      mostUrgent([...(fabrica ? fabricaCategories(issue.labels) : []), assigned && "in_progress"]),
    );
  }

  for (const pr of repo.openPullRequests.nodes) {
    const failed = pr.rollup !== null && FAILED_ROLLUPS.has(pr.rollup);
    const changesRequested = pr.reviewDecision === "CHANGES_REQUESTED";
    push(
      "pr",
      pr.number,
      pr.title,
      pr.url,
      pr.updatedAt,
      mostUrgent([
        ...(fabrica ? fabricaCategories(pr.labels) : []),
        failed && "ci_failed",
        !pr.isDraft && !changesRequested && "ready_for_review",
        (pr.isDraft || changesRequested) && "in_progress",
      ]),
    );
  }

  const branch = repo.defaultBranch;
  if (branch && branch.rollup !== null && FAILED_ROLLUPS.has(branch.rollup)) {
    const url = branch.commitUrl ? safeUrl(`${branch.commitUrl}/checks`, base) : base;
    push(
      "repo",
      null,
      `CI falhou na ${branch.name}`,
      url,
      new Date(now).toISOString(),
      "ci_failed",
    );
  }

  const since = now - DONE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const recent = (instant: string) => {
    const time = Date.parse(instant);
    return Number.isFinite(time) && time >= since && time <= now;
  };
  for (const issue of repo.closedIssues) {
    if (issue.stateReason !== "COMPLETED" || !recent(issue.closedAt)) continue;
    push("issue", issue.number, issue.title, issue.url, issue.closedAt, "done");
  }
  for (const pr of repo.mergedPullRequests) {
    if (!recent(pr.mergedAt)) continue;
    push("pr", pr.number, pr.title, pr.url, pr.mergedAt, "done");
  }

  return items;
}

function toRepo(repo: RawRepo): AttentionRepo {
  return {
    fullName: repo.fullName,
    url: repoUrl(repo),
    convention: detectConvention(repo.labels),
    status: repo.status,
    archived: repo.archived,
    truncated:
      repo.openIssues.totalCount > repo.openIssues.nodes.length ||
      repo.openPullRequests.totalCount > repo.openPullRequests.nodes.length,
  };
}

/** Classifica o retrato bruto: itens por categoria e, dentro dela, o mais recente primeiro. */
export function classifyAttention(
  raw: RawAttention,
  now: number,
): { repos: AttentionRepo[]; items: AttentionItem[] } {
  const items = raw.repos.flatMap((repo) => classifyRepo(repo, raw.viewer, now));
  items.sort((a, b) => {
    const byCategory = RANK.get(a.category)! - RANK.get(b.category)!;
    if (byCategory !== 0) return byCategory;
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  });
  return { repos: raw.repos.map(toRepo), items };
}
