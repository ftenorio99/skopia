// Busca de `GET /api/tasks` no navegador, com o erro do ADR 0007 traduzido: o runtime vê
// "sem autorização" ou erro, e o painel escolhe a mensagem pela origem ou pelo código.

import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import type { TasksResponse } from "./types";

const PREFIX = "kairo_";

// `session`: a sessão do skopia acabou. `integration`: o kairo recusou o token do servidor.
export class TasksUnauthorizedError extends UnauthorizedError {
  readonly origin: "session" | "integration";

  constructor(origin: "session" | "integration") {
    super();
    this.name = "TasksUnauthorizedError";
    this.origin = origin;
  }
}

export class TasksFetchError extends Error {
  // Código do corpo sem o prefixo `kairo_`, `invalid_body` ou `unknown`.
  readonly code: string;

  constructor(code: string) {
    super(`Falha ao buscar as tarefas: ${code}`);
    this.name = "TasksFetchError";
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

export async function fetchTasks(signal: AbortSignal): Promise<TasksResponse> {
  const response = await fetch("/api/tasks", { signal });
  if (response.status === 401) throw new TasksUnauthorizedError("session");

  const body = await readBody(response);
  if (response.status === 403) {
    const refused = body?.error === `${PREFIX}unauthorized`;
    throw new TasksUnauthorizedError(refused ? "integration" : "session");
  }
  if (response.status !== 200) {
    const error = body?.error;
    if (typeof error !== "string") throw new TasksFetchError("unknown");
    throw new TasksFetchError(error.startsWith(PREFIX) ? error.slice(PREFIX.length) : error);
  }
  if (!body || !Array.isArray(body.tasks)) throw new TasksFetchError("invalid_body");
  return body as TasksResponse;
}
