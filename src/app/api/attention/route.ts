import { defaultPanelConfig } from "@/app/panels";
import { getAttentionSnapshot } from "@/lib/attention/snapshot";
import { attentionReposKey, attentionThrottle } from "@/lib/attention/throttle";
import type { AttentionSnapshot } from "@/lib/attention/types";
import { requireSession } from "@/lib/auth/session";
import { GitHubError, type GitHubErrorCode } from "@/lib/github/errors";
import { parsePreferences } from "@/lib/preferences/parse";
import { getUserPreferences } from "@/lib/preferences/store";

// Retrato da Central de Atenção para os repositórios salvos em /settings (SPEC-85, ADR
// 0006/0007). O token do GitHub fica no servidor; o navegador só vê o retrato ou o código.
export const dynamic = "force-dynamic";

const NO_STORE = "no-store";

const FAILURES: Record<GitHubErrorCode, { status: number; error: string }> = {
  unauthorized: { status: 403, error: "github_unauthorized" },
  not_configured: { status: 503, error: "github_not_configured" },
  rate_limited: { status: 429, error: "github_rate_limited" },
  unavailable: { status: 502, error: "github_unavailable" },
  invalid_response: { status: 502, error: "github_invalid_response" },
  invalid_request: { status: 500, error: "internal" },
};

function failure(status: number, error: string, retryAfterSeconds?: number) {
  const headers = new Headers({ "Cache-Control": NO_STORE });
  if (retryAfterSeconds !== undefined) headers.set("Retry-After", String(retryAfterSeconds));
  const body = retryAfterSeconds === undefined ? { error } : { error, retryAfterSeconds };
  return Response.json(body, { status, headers });
}

function ok(body: AttentionSnapshot & { throttled?: boolean }) {
  return Response.json(body, { headers: { "Cache-Control": NO_STORE } });
}

export async function GET(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return failure(401, "unauthorized");
  }

  try {
    const row = await getUserPreferences(session.user.id);
    const { attentionRepos } = parsePreferences(row, defaultPanelConfig);

    // Sem repositórios, nada a perguntar ao GitHub: o painel pede a lista (SPEC-86).
    if (attentionRepos.length === 0) {
      return ok({
        fetchedAt: new Date().toISOString(),
        viewer: null,
        repos: [],
        items: [],
        rateLimit: null,
      });
    }

    const key = attentionReposKey(attentionRepos);
    const decision = attentionThrottle.check(key);
    if (decision.kind === "blocked") {
      return failure(429, "github_rate_limited", decision.retryAfterSeconds);
    }
    if (decision.kind === "cached") {
      return ok({ ...decision.snapshot, throttled: true });
    }

    const snapshot = await getAttentionSnapshot(attentionRepos, { signal: request.signal });
    attentionThrottle.recordSuccess(key, snapshot);
    return ok(snapshot);
  } catch (error) {
    if (error instanceof GitHubError) {
      if (error.code === "rate_limited") {
        const seconds = attentionThrottle.recordRateLimited(error.retryAfterSeconds);
        return failure(429, "github_rate_limited", seconds);
      }
      const { status, error: code } = FAILURES[error.code];
      return failure(status, code);
    }
    return failure(500, "internal");
  }
}
