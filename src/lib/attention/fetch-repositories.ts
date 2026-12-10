// Busca, no navegador, dos repositórios que o token de leitura enxerga (SPEC-91). Sem
// `server-only`: só fala com a rota do skopia, nunca com o GitHub.

export type TokenRepositoryView = {
  fullName: string;
  private: boolean;
  archived: boolean;
  pushedAt: string | null;
};

export type TokenRepositoriesFailure =
  "session" | "not_configured" | "unauthorized" | "rate_limited" | "unavailable";

export type TokenRepositoriesResult =
  | { ok: true; repos: TokenRepositoryView[]; truncated: boolean }
  | { ok: false; reason: TokenRepositoriesFailure };

const BY_ERROR: Record<string, TokenRepositoriesFailure> = {
  github_not_configured: "not_configured",
  github_unauthorized: "unauthorized",
  github_rate_limited: "rate_limited",
};

function isRepository(value: unknown): value is TokenRepositoryView {
  if (typeof value !== "object" || value === null) return false;
  const repo = value as Record<string, unknown>;
  return (
    typeof repo.fullName === "string" &&
    typeof repo.private === "boolean" &&
    typeof repo.archived === "boolean" &&
    (repo.pushedAt === null || typeof repo.pushedAt === "string")
  );
}

export async function fetchTokenRepositories(
  signal?: AbortSignal,
): Promise<TokenRepositoriesResult> {
  let response: Response;
  try {
    response = await fetch("/api/attention/repositories", { signal, cache: "no-store" });
  } catch (error) {
    if (signal?.aborted) throw error;
    return { ok: false, reason: "unavailable" };
  }
  if (response.status === 401) return { ok: false, reason: "session" };
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const record =
    typeof body === "object" && body !== null ? (body as Record<string, unknown>) : null;
  if (!response.ok) {
    const code = typeof record?.error === "string" ? record.error : "";
    return { ok: false, reason: BY_ERROR[code] ?? "unavailable" };
  }
  if (!record || !Array.isArray(record.repos) || !record.repos.every(isRepository)) {
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, repos: record.repos, truncated: record.truncated === true };
}
