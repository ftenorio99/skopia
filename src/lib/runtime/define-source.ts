// Declaração de uma fonte de dados do runtime de atualização (SPEC-9, ADR 0004).

export const DEFAULT_TIMEOUT_MS = 15_000;

export type SourceConfig<T> = {
  // Chave única da fonte: deduplica assinantes e compõe a chave do cache.
  key: string;
  // Deve respeitar o `signal` e lançar `UnauthorizedError` em 401/403 (o `fetchJson` já faz).
  fetcher: (signal: AbortSignal) => Promise<T>;
  intervalMs: number;
  // Idade a partir da qual o dado é velho (o próprio limite já conta).
  staleAfterMs: number;
  timeoutMs?: number;
  // Obrigatório: cada fonte decide se o dado pode ficar no aparelho.
  cache: boolean;
};

export type Source<T> = Readonly<Required<SourceConfig<T>>>;

function isPositiveInteger(value: number) {
  return Number.isInteger(value) && value > 0;
}

// Declare as fontes no nível do módulo: o `useSource` espera sempre o mesmo objeto.
export function defineSource<T>(config: SourceConfig<T>): Source<T> {
  const { key, intervalMs, staleAfterMs, timeoutMs = DEFAULT_TIMEOUT_MS } = config;

  if (typeof key !== "string" || !/^[a-z0-9-]{1,64}$/.test(key)) {
    throw new Error("key inválida: use de 1 a 64 caracteres em [a-z0-9-]");
  }
  if (!isPositiveInteger(intervalMs)) {
    throw new Error("intervalMs inválido: use um inteiro maior que 0");
  }
  if (!Number.isInteger(staleAfterMs) || staleAfterMs < intervalMs) {
    throw new Error("staleAfterMs inválido: use um inteiro maior ou igual a intervalMs");
  }
  if (!isPositiveInteger(timeoutMs)) {
    throw new Error("timeoutMs inválido: use um inteiro maior que 0");
  }

  return Object.freeze({ ...config, timeoutMs });
}
