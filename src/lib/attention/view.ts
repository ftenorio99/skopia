// Apresentação do painel Central de Atenção (SPEC-86): funções puras, sem React, para o
// resumo, os filtros, a paginação e os textos de cada item.
import {
  HUMAN_ATTENTION_CATEGORIES,
  type AttentionCategory,
  type AttentionItem,
  type AttentionRepo,
} from "./types";

export const ATTENTION_PAGE_SIZE = 4;

export type HumanCategory = Exclude<AttentionCategory, "in_progress" | "done">;

/** Rótulos do resumo "Precisa de você", na ordem de urgência. */
export const SUMMARY_LABELS: Record<HumanCategory, string> = {
  escalated: "Escalonadas",
  external_action: "Ação externa",
  ci_failed: "CI falhou",
  spec_awaiting_approval: "Specs para aprovar",
  awaiting_info: "Aguardando info",
  ready_for_review: "PRs para revisar",
};

const CATEGORY_TAGS: Record<Exclude<AttentionCategory, "done">, string> = {
  escalated: "Escalonada",
  external_action: "Ação externa",
  ci_failed: "CI falhou",
  spec_awaiting_approval: "Spec para aprovar",
  awaiting_info: "Aguardando info",
  ready_for_review: "PR para revisar",
  in_progress: "Em andamento",
};

export type AttentionTone = "danger" | "accent" | "neutral";

const DANGER = new Set<AttentionCategory>(["escalated", "external_action", "ci_failed"]);
const ACCENT = new Set<AttentionCategory>([
  "spec_awaiting_approval",
  "awaiting_info",
  "ready_for_review",
]);

/** Três níveis de cor: perigo (quebrado ou parado), destaque (pede o Fernando) e neutro. */
export function categoryTone(category: AttentionCategory): AttentionTone {
  if (DANGER.has(category)) return "danger";
  return ACCENT.has(category) ? "accent" : "neutral";
}

export function isHumanCategory(category: AttentionCategory): category is HumanCategory {
  return HUMAN_ATTENTION_CATEGORIES.includes(category);
}

/** Etiqueta do item: a categoria no singular; o concluído diz "Mergeado" no PR. */
export function itemTag(item: AttentionItem): string {
  if (item.category === "done") return item.kind === "pr" ? "Mergeado" : "Concluída";
  return CATEGORY_TAGS[item.category];
}

export type AttentionSummary = { total: number; counts: Record<HumanCategory, number> };

/** Soma só as seis categorias que pedem uma ação humana (CA2). */
export function summarizeAttention(items: readonly AttentionItem[]): AttentionSummary {
  const counts = Object.fromEntries(
    HUMAN_ATTENTION_CATEGORIES.map((category) => [category, 0]),
  ) as Record<HumanCategory, number>;
  let total = 0;
  for (const item of items) {
    if (!isHumanCategory(item.category)) continue;
    counts[item.category] += 1;
    total += 1;
  }
  return { total, counts };
}

export type AttentionFilter = "attention" | "in_progress" | "done";

export const ATTENTION_FILTERS: {
  id: AttentionFilter;
  label: string;
  empty: string;
  hint: string | null;
}[] = [
  {
    id: "attention",
    label: "Atenção",
    empty: "Nada pede você agora.",
    hint: "Os itens que precisam de você aparecem aqui.",
  },
  { id: "in_progress", label: "Em andamento", empty: "Nada em andamento.", hint: null },
  { id: "done", label: "Concluído", empty: "Nada concluído nos últimos 7 dias.", hint: null },
];

/** Itens do filtro, na ordem do retrato (categoria, depois o mais recente). */
export function filterAttention(
  items: readonly AttentionItem[],
  filter: AttentionFilter,
): AttentionItem[] {
  if (filter === "attention") return items.filter((item) => isHumanCategory(item.category));
  return items.filter((item) => item.category === filter);
}

export function paginateAttention<T>(items: readonly T[], page: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / ATTENTION_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    items: items.slice((current - 1) * ATTENTION_PAGE_SIZE, current * ATTENTION_PAGE_SIZE),
    page: current,
    pageCount,
  };
}

/** Contagem curta: acima de 99 vira "99+", para caber no resumo e nos filtros. */
export function formatCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Idade relativa: "agora", "há 5 min", "há 3 h", "há 2 d". */
export function relativeAge(iso: string, now: number): string {
  const age = now - Date.parse(iso);
  if (!Number.isFinite(age) || age < MINUTE) return "agora";
  if (age < HOUR) return `há ${Math.floor(age / MINUTE)} min`;
  if (age < DAY) return `há ${Math.floor(age / HOUR)} h`;
  return `há ${Math.floor(age / DAY)} d`;
}

function ownerOf(fullName: string): string {
  return fullName.split("/")[0]!.toLowerCase();
}

/**
 * Nome do repositório como o painel mostra: sem o dono quando todos os repositórios do
 * retrato são do mesmo dono.
 */
export function repoNamer(repos: readonly AttentionRepo[]): (fullName: string) => string {
  const owners = new Set(repos.map((repo) => ownerOf(repo.fullName)));
  if (owners.size !== 1) return (fullName) => fullName;
  return (fullName) => fullName.slice(fullName.indexOf("/") + 1);
}

/** Nome acessível do item: "<categoria>: <título>, <repositório> #<número>". */
export function itemAccessibleName(item: AttentionItem, repoName: string): string {
  const where = item.number === null ? repoName : `${repoName} #${item.number}`;
  return `${itemTag(item)}: ${item.title}, ${where}`;
}

/** Repositórios do retrato que o token não alcança (`forbidden` ou `not_found`). */
export function unreachableRepos(repos: readonly AttentionRepo[]): string[] {
  return repos.filter((repo) => repo.status !== "ok").map((repo) => repo.fullName);
}

/** Repositórios com a lista cortada (mais de 50 issues ou 30 PRs abertos). */
export function truncatedRepos(repos: readonly AttentionRepo[]): string[] {
  return repos.filter((repo) => repo.truncated).map((repo) => repo.fullName);
}

export function unreachableLabel(count: number): string {
  return count === 1 ? "1 repositório sem acesso" : `${count} repositórios sem acesso`;
}
