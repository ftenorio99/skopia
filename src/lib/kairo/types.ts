// Tipos da API v1 do kairo. Sem `server-only`: os componentes do navegador podem usá-los
// (ADR 0006). Datas e horas locais (America/Sao_Paulo) como texto `AAAA-MM-DD` e `HH:MM`;
// instantes em ISO 8601 UTC; campo sem valor vem `null`.

/** Intervalo de datas locais `AAAA-MM-DD`, inclusivo nas duas pontas. */
export type KairoDateRange = { start: string; end: string };

/** Envelope de sucesso do kairo, sem os campos extras (como `changedEventIds`). */
export type KairoPage<T> = { data: T[]; syncedAt: string };

export type KairoRepeat = "daily" | "weekly" | "monthly" | "yearly";

export type KairoEvent = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  allDay: boolean;
  startDate: string;
  startTime: string | null;
  endDate: string;
  endTime: string | null;
  repeat: KairoRepeat | null;
  repeatUntil: string | null;
  occurrenceDate: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type KairoTask = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  dueTime: string | null;
  listId: string | null;
  repeat: KairoRepeat | null;
  repeatUntil: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** Tarefa da listagem com intervalo: `virtual` marca as ocorrências futuras das recorrentes. */
export type KairoTaskOccurrence = KairoTask & { virtual: boolean };

export type KairoList = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** Resposta de `POST /api/v1/tarefas/{id}/concluir` (SPEC-16). `next` é a próxima ocorrência. */
export type KairoCompletion = { data: KairoTask; next: KairoTask | null; syncedAt: string };

export type KairoErrorCode =
  | "not_configured"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "invalid_request"
  | "unavailable"
  | "invalid_response";
