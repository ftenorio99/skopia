import "server-only";

import type { KairoErrorCode } from "./types";

// Mensagens fixas por código: nunca levam o token nem o cabeçalho Authorization.
const MESSAGES: Record<KairoErrorCode, string> = {
  not_configured: "O kairo não está configurado no servidor.",
  unauthorized: "O kairo recusou o token de API.",
  forbidden: "O token de API não tem a permissão para esta ação.",
  not_found: "A tarefa não foi encontrada no kairo.",
  rate_limited: "O limite de requisições do kairo foi atingido.",
  invalid_request: "A requisição ao kairo é inválida.",
  unavailable: "O kairo está indisponível.",
  invalid_response: "O kairo respondeu fora do esperado.",
};

type KairoErrorOptions = {
  status?: number | null;
  retryAfterSeconds?: number | null;
  detail?: string | null;
  /** Complemento fixo da mensagem (ex.: o nome da variável que falta). Nunca o token. */
  hint?: string;
};

export class KairoError extends Error {
  readonly code: KairoErrorCode;
  readonly status: number | null;
  readonly retryAfterSeconds: number | null;
  readonly detail: string | null;

  constructor(code: KairoErrorCode, options: KairoErrorOptions = {}) {
    super(options.hint ? `${MESSAGES[code]} ${options.hint}` : MESSAGES[code]);
    this.name = "KairoError";
    this.code = code;
    this.status = options.status ?? null;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.detail = options.detail ?? null;
  }
}
