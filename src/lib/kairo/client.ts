import "server-only";

import { readKairoConfig } from "./config";
import { KairoError } from "./errors";
import type {
  KairoDateRange,
  KairoEvent,
  KairoList,
  KairoPage,
  KairoTask,
  KairoTaskOccurrence,
} from "./types";

export type KairoClientOptions = {
  baseUrl: string;
  token: string;
  /** Injetável para os testes rodarem sem rede. Padrão: o `fetch` global. */
  fetch?: typeof fetch;
  /** Tempo limite de cada chamada, em milissegundos. Padrão: 10 000. */
  timeoutMs?: number;
};

export type KairoCallOptions = { signal?: AbortSignal };

export type KairoClient = {
  listEvents(range: KairoDateRange, options?: KairoCallOptions): Promise<KairoPage<KairoEvent>>;
  listTasks(options?: KairoCallOptions): Promise<KairoPage<KairoTask>>;
  listTaskOccurrences(
    range: KairoDateRange,
    options?: KairoCallOptions,
  ): Promise<KairoPage<KairoTaskOccurrence>>;
  listLists(options?: KairoCallOptions): Promise<KairoPage<KairoList>>;
};

// Fica abaixo dos 15 s do runtime do navegador (SPEC-9), para o route handler responder
// com o erro antes de o navegador desistir.
export const DEFAULT_TIMEOUT_MS = 10_000;

// Mesmo limite do kairo: o intervalo vai de `inicio` a `fim`, no máximo 366 dias depois.
const MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// Converte `AAAA-MM-DD` em milissegundos UTC, ou `null` se o formato ou a data não existem.
function parseDate(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return time;
}

// Valida o intervalo antes de chamar o kairo: um erro de programação não gasta o limite
// de 60 requisições por minuto.
function rangeParams(range: KairoDateRange): Record<string, string> {
  const start = parseDate(range?.start);
  const end = parseDate(range?.end);
  if (start === null || end === null) {
    throw new KairoError("invalid_request", { detail: "Datas no formato AAAA-MM-DD." });
  }
  const days = Math.round((end - start) / DAY_MS);
  if (days < 0 || days > MAX_RANGE_DAYS) {
    throw new KairoError("invalid_request", {
      detail: `O fim vai do início até ${MAX_RANGE_DAYS} dias depois.`,
    });
  }
  return { inicio: range.start, fim: range.end };
}

function parseRetryAfter(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value.trim())) return null;
  return Number(value.trim());
}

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

// Confere só o envelope e o `id` de cada item; o resto do contrato é fixo na v1.
function parsePage<T>(text: string, status: number): KairoPage<T> {
  const body = parseJson(text);
  if (
    !isRecord(body) ||
    !Array.isArray(body.data) ||
    typeof body.syncedAt !== "string" ||
    !body.data.every((item) => isRecord(item) && typeof item.id === "string")
  ) {
    throw new KairoError("invalid_response", { status });
  }
  return { data: body.data as T[], syncedAt: body.syncedAt };
}

async function errorFromResponse(response: Response): Promise<KairoError> {
  const { status } = response;
  if (status === 401 || status === 403) {
    return new KairoError("unauthorized", { status });
  }
  if (status === 429) {
    return new KairoError("rate_limited", {
      status,
      retryAfterSeconds: parseRetryAfter(response.headers.get("Retry-After")),
    });
  }
  if (status === 400) {
    const body = parseJson(await response.text());
    const detail = isRecord(body) && typeof body.message === "string" ? body.message : null;
    return new KairoError("invalid_request", { status, detail });
  }
  if (status >= 500 && status <= 599) {
    return new KairoError("unavailable", { status });
  }
  return new KairoError("invalid_response", { status });
}

export function createKairoClient(options: KairoClientOptions): KairoClient {
  const { baseUrl, token } = options;
  const fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function get<T>(
    resource: string,
    params: Record<string, string> | null,
    callOptions: KairoCallOptions = {},
  ): Promise<KairoPage<T>> {
    const callerSignal = callOptions.signal;
    callerSignal?.throwIfAborted();

    const query = params ? `?${new URLSearchParams(params)}` : "";
    const url = `${baseUrl}/api/v1/${resource}${query}`;

    // `setTimeout` com um AbortController próprio (e não `AbortSignal.timeout`), para o
    // tempo limite seguir o relógio falso dos testes.
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onCallerAbort = () => controller.abort(callerSignal?.reason);
    callerSignal?.addEventListener("abort", onCallerAbort, { once: true });

    // Abort de quem chamou rejeita com o motivo dele; o resto vira `unavailable`.
    const failure = (): unknown => {
      if (callerSignal?.aborted) return callerSignal.reason;
      return new KairoError("unavailable");
    };

    try {
      let response: Response;
      try {
        response = await fetchFn(url, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          cache: "no-store",
          // Não segue redirecionamentos: o token não vai para outro endereço.
          redirect: "manual",
          signal: controller.signal,
        });
      } catch {
        throw failure();
      }

      let result: KairoPage<T> | KairoError;
      try {
        result =
          response.status >= 200 && response.status <= 299
            ? parsePage<T>(await response.text(), response.status)
            : await errorFromResponse(response);
      } catch (error) {
        if (error instanceof KairoError) throw error;
        // Corpo interrompido no meio (abort, tempo limite ou queda da conexão).
        throw failure();
      }
      if (callerSignal?.aborted) throw callerSignal.reason;
      if (timedOut) throw new KairoError("unavailable");
      if (result instanceof KairoError) throw result;
      return result;
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", onCallerAbort);
    }
  }

  // `async` para o intervalo inválido virar promessa rejeitada, e não erro síncrono.
  return {
    listEvents: async (range, callOptions) =>
      get<KairoEvent>("eventos", rangeParams(range), callOptions),
    listTasks: (callOptions) => get<KairoTask>("tarefas", null, callOptions),
    listTaskOccurrences: async (range, callOptions) =>
      get<KairoTaskOccurrence>("tarefas", rangeParams(range), callOptions),
    listLists: (callOptions) => get<KairoList>("listas", null, callOptions),
  };
}

/** Cliente com a configuração do ambiente, montado na hora do uso (nunca na importação). */
export function getKairoClient(): KairoClient {
  return createKairoClient(readKairoConfig());
}
