import "server-only";

import { GitHubError, type GitHubErrorCode } from "@/lib/github/errors";

import { attentionThrottle } from "./throttle";

// Respostas de erro das rotas da Central de Atenção (ADR 0007, SPEC-85 e SPEC-91), sempre
// `no-store`. O limite do GitHub fica guardado na mesma espera do processo.
export const NO_STORE = "no-store";

const FAILURES: Record<GitHubErrorCode, { status: number; error: string }> = {
  unauthorized: { status: 403, error: "github_unauthorized" },
  not_configured: { status: 503, error: "github_not_configured" },
  rate_limited: { status: 429, error: "github_rate_limited" },
  unavailable: { status: 502, error: "github_unavailable" },
  invalid_response: { status: 502, error: "github_invalid_response" },
  invalid_request: { status: 500, error: "internal" },
};

export function failure(status: number, error: string, retryAfterSeconds?: number) {
  const headers = new Headers({ "Cache-Control": NO_STORE });
  if (retryAfterSeconds !== undefined) headers.set("Retry-After", String(retryAfterSeconds));
  const body = retryAfterSeconds === undefined ? { error } : { error, retryAfterSeconds };
  return Response.json(body, { status, headers });
}

/** Traduz a falha de uma chamada ao GitHub; o limite passa a valer para as duas rotas. */
export function githubFailure(error: unknown) {
  if (!(error instanceof GitHubError)) return failure(500, "internal");
  if (error.code === "rate_limited") {
    const seconds = attentionThrottle.recordRateLimited(error.retryAfterSeconds);
    return failure(429, "github_rate_limited", seconds);
  }
  const { status, error: code } = FAILURES[error.code];
  return failure(status, code);
}
