import { NO_STORE, failure, githubFailure } from "@/lib/attention/route-errors";
import { attentionThrottle } from "@/lib/attention/throttle";
import { requireSession } from "@/lib/auth/session";
import { getTokenRepositories } from "@/lib/github/repositories-query";

// Repositórios que o token de leitura enxerga, para a escolha em /settings (SPEC-91, ADR
// 0006/0007). O navegador só recebe nomes e selos; o token fica no servidor.
export const dynamic = "force-dynamic";

// Chave que nunca coincide com uma lista de repositórios: só a espera do limite importa aqui.
const KEY = "\u0000token-repositories";

export async function GET(request: Request) {
  try {
    await requireSession();
  } catch {
    return failure(401, "unauthorized");
  }

  const decision = attentionThrottle.check(KEY);
  if (decision.kind === "blocked") {
    return failure(429, "github_rate_limited", decision.retryAfterSeconds);
  }

  try {
    const body = await getTokenRepositories({ signal: request.signal });
    return Response.json(body, { headers: { "Cache-Control": NO_STORE } });
  } catch (error) {
    return githubFailure(error);
  }
}
