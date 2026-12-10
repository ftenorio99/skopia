import "server-only";

export type GitHubErrorCode =
  | "not_configured"
  | "unauthorized"
  | "rate_limited"
  | "invalid_request"
  | "unavailable"
  | "invalid_response";

// Mensagens fixas por código: nunca levam o token nem o corpo devolvido pelo GitHub.
const MESSAGES: Record<GitHubErrorCode, string> = {
  not_configured: "O GitHub não está configurado no servidor.",
  unauthorized: "O GitHub recusou o token de leitura.",
  rate_limited: "O limite de requisições do GitHub foi atingido.",
  invalid_request: "A requisição ao GitHub é inválida.",
  unavailable: "O GitHub está indisponível.",
  invalid_response: "O GitHub respondeu fora do esperado.",
};

type GitHubErrorOptions = {
  status?: number | null;
  retryAfterSeconds?: number | null;
  /** Complemento fixo da mensagem (ex.: o nome da variável que falta). Nunca o token. */
  hint?: string;
};

export class GitHubError extends Error {
  readonly code: GitHubErrorCode;
  readonly status: number | null;
  readonly retryAfterSeconds: number | null;

  constructor(code: GitHubErrorCode, options: GitHubErrorOptions = {}) {
    super(options.hint ? `${MESSAGES[code]} ${options.hint}` : MESSAGES[code]);
    this.name = "GitHubError";
    this.code = code;
    this.status = options.status ?? null;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
  }
}
