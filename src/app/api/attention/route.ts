import { defaultPanelConfig } from "@/app/panels";
import { getAttentionSnapshot } from "@/lib/attention/snapshot";
import { NO_STORE, failure, githubFailure } from "@/lib/attention/route-errors";
import { attentionReposKey, attentionThrottle } from "@/lib/attention/throttle";
import type { AttentionSnapshot } from "@/lib/attention/types";
import { requireSession } from "@/lib/auth/session";
import { parsePreferences } from "@/lib/preferences/parse";
import { getUserPreferences } from "@/lib/preferences/store";

// Retrato da Central de Atenção para os repositórios salvos em /settings (SPEC-85, ADR
// 0006/0007). O token do GitHub fica no servidor; o navegador só vê o retrato ou o código.
export const dynamic = "force-dynamic";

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
    return githubFailure(error);
  }
}
