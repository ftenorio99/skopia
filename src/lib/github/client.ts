import "server-only";

import { GitHubError } from "./errors";

export type GitHubClientOptions = {
  apiUrl: string;
  token: string;
  /** Injetável para os testes rodarem sem rede. Padrão: o `fetch` global. */
  fetch?: typeof fetch;
  /** Tempo limite de cada chamada, em milissegundos. Padrão: 10 000. */
  timeoutMs?: number;
  /** Relógio para calcular a espera do limite. Padrão: `Date.now`. */
  now?: () => number;
};

export type GitHubCallOptions = { signal?: AbortSignal };

/** Erro de um caminho da resposta GraphQL (ex.: um repositório que não existe). */
export type GitHubGraphQLError = {
  type: string | null;
  path: (string | number)[];
};

export type GitHubQueryResult = {
  data: Record<string, unknown>;
  errors: GitHubGraphQLError[];
};

export type GitHubClient = {
  /** Só consultas: o cliente recusa `mutation` e `subscription` (F14, fase 1 só de leitura). */
  query(
    text: string,
    variables: Record<string, unknown>,
    options?: GitHubCallOptions,
  ): Promise<GitHubQueryResult>;
};

// Abaixo dos 15 s do runtime do navegador (SPEC-9), como o kairo.
export const DEFAULT_TIMEOUT_MS = 10_000;

const WRITE_OPERATION = /\b(mutation|subscription)\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function parseSeconds(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value.trim())) return null;
  return Number(value.trim());
}

// Segundos até liberar: `retry-after` quando vem; senão o `x-ratelimit-reset` (epoch em s).
function retryAfterFrom(headers: Headers, now: number): number | null {
  const retryAfter = parseSeconds(headers.get("retry-after"));
  if (retryAfter !== null) return retryAfter;
  const reset = parseSeconds(headers.get("x-ratelimit-reset"));
  if (reset === null) return null;
  return Math.max(0, Math.ceil(reset - now / 1000));
}

function errorFromResponse(response: Response, now: number): GitHubError {
  const { status, headers } = response;
  if (status === 401) return new GitHubError("unauthorized", { status });
  if (status === 403 || status === 429) {
    const limited =
      status === 429 ||
      headers.get("x-ratelimit-remaining")?.trim() === "0" ||
      headers.get("retry-after") !== null;
    if (limited) {
      return new GitHubError("rate_limited", {
        status,
        retryAfterSeconds: retryAfterFrom(headers, now),
      });
    }
    return new GitHubError("unauthorized", { status });
  }
  if (status === 400 || status === 422) return new GitHubError("invalid_request", { status });
  if (status >= 500 && status <= 599) return new GitHubError("unavailable", { status });
  return new GitHubError("invalid_response", { status });
}

function parseErrors(value: unknown): GitHubGraphQLError[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => ({
    type: typeof item.type === "string" ? item.type : null,
    path: Array.isArray(item.path)
      ? item.path.filter((part) => typeof part === "string" || typeof part === "number")
      : [],
  }));
}

function parseBody(text: string, response: Response, now: number): GitHubQueryResult {
  const body = parseJson(text);
  if (!isRecord(body)) throw new GitHubError("invalid_response", { status: response.status });
  const errors = parseErrors(body.errors);
  if (errors.some((error) => error.type === "RATE_LIMITED")) {
    throw new GitHubError("rate_limited", {
      status: response.status,
      retryAfterSeconds: retryAfterFrom(response.headers, now),
    });
  }
  if (!isRecord(body.data)) {
    throw new GitHubError("invalid_response", { status: response.status });
  }
  return { data: body.data, errors };
}

export function createGitHubClient(options: GitHubClientOptions): GitHubClient {
  const { apiUrl, token } = options;
  const fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const now = options.now ?? Date.now;

  async function query(
    text: string,
    variables: Record<string, unknown>,
    callOptions: GitHubCallOptions = {},
  ): Promise<GitHubQueryResult> {
    // Recusa antes de chamar: um erro de programação nunca escreve no GitHub.
    if (WRITE_OPERATION.test(text)) {
      throw new GitHubError("invalid_request", { hint: "Só consultas são permitidas." });
    }

    const callerSignal = callOptions.signal;
    callerSignal?.throwIfAborted();

    // `setTimeout` com um AbortController próprio, para o tempo limite seguir o relógio falso
    // dos testes (como o cliente do kairo).
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onCallerAbort = () => controller.abort(callerSignal?.reason);
    callerSignal?.addEventListener("abort", onCallerAbort, { once: true });

    const failure = (): unknown => {
      if (callerSignal?.aborted) return callerSignal.reason;
      return new GitHubError("unavailable");
    };

    try {
      let response: Response;
      try {
        response = await fetchFn(`${apiUrl}/graphql`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ query: text, variables }),
          cache: "no-store",
          // Não segue redirecionamentos: o token não vai para outro endereço.
          redirect: "manual",
          signal: controller.signal,
        });
      } catch {
        throw failure();
      }

      let result: GitHubQueryResult | GitHubError;
      try {
        result =
          response.status >= 200 && response.status <= 299
            ? parseBody(await response.text(), response, now())
            : errorFromResponse(response, now());
      } catch (error) {
        if (error instanceof GitHubError) throw error;
        throw failure();
      }
      if (callerSignal?.aborted) throw callerSignal.reason;
      if (timedOut) throw new GitHubError("unavailable");
      if (result instanceof GitHubError) throw result;
      return result;
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", onCallerAbort);
    }
  }

  return { query };
}
