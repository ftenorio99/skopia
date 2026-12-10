// Busca de `GET /api/attention` no navegador, com o erro do ADR 0007 traduzido: o runtime vê
// "sem autorização" ou erro, e o painel escolhe a mensagem pela origem ou pelo código.
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import type { AttentionSnapshot } from "./types";

const PREFIX = "github_";

// `session`: a sessão do skopia acabou. `integration`: o GitHub recusou o token do servidor.
export class AttentionUnauthorizedError extends UnauthorizedError {
  readonly origin: "session" | "integration";

  constructor(origin: "session" | "integration") {
    super();
    this.name = "AttentionUnauthorizedError";
    this.origin = origin;
  }
}

export class AttentionFetchError extends Error {
  /** Código do corpo sem o prefixo `github_`, `invalid_body` ou `unknown`. */
  readonly code: string;
  /** Segundos até o GitHub liberar, quando o código é `rate_limited`. */
  readonly retryAfterSeconds: number | null;
  /** Instante (ms) em que o GitHub volta a responder, para o painel mostrar a hora. */
  readonly retryAt: number | null;

  constructor(code: string, retryAfterSeconds: number | null = null, now = Date.now()) {
    super(`Falha ao buscar a Central de Atenção: ${code}`);
    this.name = "AttentionFetchError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.retryAt = retryAfterSeconds === null ? null : now + retryAfterSeconds * 1000;
  }
}

async function readBody(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function fetchAttention(signal: AbortSignal): Promise<AttentionSnapshot> {
  const response = await fetch("/api/attention", { signal });
  if (response.status === 401) throw new AttentionUnauthorizedError("session");

  const body = await readBody(response);
  if (response.status === 403) {
    const refused = body?.error === `${PREFIX}unauthorized`;
    throw new AttentionUnauthorizedError(refused ? "integration" : "session");
  }
  if (response.status !== 200) {
    const error = body?.error;
    if (typeof error !== "string") throw new AttentionFetchError("unknown");
    const code = error.startsWith(PREFIX) ? error.slice(PREFIX.length) : error;
    const retry = typeof body?.retryAfterSeconds === "number" ? body.retryAfterSeconds : null;
    throw new AttentionFetchError(code, retry);
  }
  if (
    !body ||
    typeof body.fetchedAt !== "string" ||
    !Array.isArray(body.repos) ||
    !Array.isArray(body.items)
  ) {
    throw new AttentionFetchError("invalid_body");
  }
  return body as unknown as AttentionSnapshot;
}
