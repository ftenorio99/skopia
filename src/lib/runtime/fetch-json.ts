// Busca de JSON usada pelas fontes: traduz o status HTTP nos erros que o runtime entende.

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Resposta HTTP ${status}`);
    this.name = "HttpError";
    this.status = status;
  }
}

// 401 ou 403: o runtime não tenta de novo sozinho.
export class UnauthorizedError extends Error {
  constructor() {
    super("Sem autorização");
    this.name = "UnauthorizedError";
  }
}

export async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (response.status === 401 || response.status === 403) throw new UnauthorizedError();
  if (!response.ok) throw new HttpError(response.status);
  return (await response.json()) as T;
}
