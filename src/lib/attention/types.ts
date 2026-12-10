// Tipos do retrato da Central de Atenção (F14, SPEC-84). Sem `server-only`: o navegador os
// usa para desenhar o painel (ADR 0006).

/** Categorias na ordem de urgência: a primeira que se aplica vale. */
export const ATTENTION_CATEGORIES = [
  "escalated",
  "external_action",
  "ci_failed",
  "spec_awaiting_approval",
  "awaiting_info",
  "ready_for_review",
  "in_progress",
  "done",
] as const;

export type AttentionCategory = (typeof ATTENTION_CATEGORIES)[number];

/** As seis categorias que pedem uma ação humana agora. */
export const HUMAN_ATTENTION_CATEGORIES: readonly AttentionCategory[] = ATTENTION_CATEGORIES.slice(
  0,
  6,
);

export type AttentionConvention = "fabrica" | "native";

export type AttentionRepoStatus = "ok" | "not_found" | "forbidden";

export type AttentionRepo = {
  /** `dono/nome`, como o GitHub devolve (ou como foi pedido, se não veio). */
  fullName: string;
  url: string;
  convention: AttentionConvention;
  status: AttentionRepoStatus;
  archived: boolean;
  /** Mais de 50 issues ou 30 PRs abertos: o resto ficou fora do retrato. */
  truncated: boolean;
};

export type AttentionItemKind = "issue" | "pr" | "repo";

export type AttentionItem = {
  id: string;
  /** `dono/nome` do repositório. */
  repo: string;
  kind: AttentionItemKind;
  /** Número da issue ou do PR; `null` no item de repositório (CI da branch padrão). */
  number: number | null;
  /** Texto puro: o painel nunca o interpreta como HTML ou Markdown. */
  title: string;
  /** Sempre em `https://github.com/`. */
  url: string;
  /** Instante ISO 8601: atualização, fechamento ou merge, conforme a categoria. */
  updatedAt: string;
  category: AttentionCategory;
};

export type AttentionSnapshot = {
  fetchedAt: string;
  viewer: string | null;
  repos: AttentionRepo[];
  items: AttentionItem[];
  rateLimit: { remaining: number; resetAt: string } | null;
};
