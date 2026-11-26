// Busca de `GET /api/agenda` no navegador, com o erro do ADR 0007 traduzido.

import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { monthRange } from "./calendar";
import type { AgendaResponse } from "./types";

const PREFIX = "kairo_";

export class AgendaUnauthorizedError extends UnauthorizedError {
  readonly origin: "session" | "integration";

  constructor(origin: "session" | "integration") {
    super();
    this.name = "AgendaUnauthorizedError";
    this.origin = origin;
  }
}

export class AgendaFetchError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`Falha ao buscar a agenda: ${code}`);
    this.name = "AgendaFetchError";
    this.code = code;
  }
}

async function readBody(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function fetchAgenda(month: string, signal: AbortSignal): Promise<AgendaResponse> {
  const { start, end } = monthRange(month);
  const query = new URLSearchParams({ start, end });
  const response = await fetch(`/api/agenda?${query.toString()}`, { signal });
  if (response.status === 401) throw new AgendaUnauthorizedError("session");

  const body = await readBody(response);
  if (response.status === 403) {
    const refused = body?.error === `${PREFIX}unauthorized`;
    throw new AgendaUnauthorizedError(refused ? "integration" : "session");
  }
  if (response.status !== 200) {
    const error = body?.error;
    if (typeof error !== "string") throw new AgendaFetchError("unknown");
    throw new AgendaFetchError(error.startsWith(PREFIX) ? error.slice(PREFIX.length) : error);
  }
  if (!body || !Array.isArray(body.events)) throw new AgendaFetchError("invalid_body");
  return body as AgendaResponse;
}
