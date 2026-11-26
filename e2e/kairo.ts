import type { KairoEvent, KairoList, KairoTask } from "../src/lib/kairo/types";

// Acesso dos testes ao kairo falso (e2e/fake-kairo.ts), sem rede externa.

export const KAIRO_PORT = 3101;
export const KAIRO_URL = `http://127.0.0.1:${KAIRO_PORT}`;
// Só vale no kairo falso: não é um token de verdade.
export const KAIRO_TOKEN = "token-de-teste-do-kairo-falso";

export type KairoState = {
  tasks?: KairoTask[];
  lists?: KairoList[];
  events?: KairoEvent[];
  // Quando presente, `/tarefas` responde este status de falha.
  tasksStatus?: number;
  // Quando presente, `/eventos` responde este status de falha.
  eventsStatus?: number;
  // Quando presente, a próxima conclusão responde este status, uma só vez.
  completeStatus?: number;
  // Com `completeStatus`, o valor do cabeçalho `Retry-After`.
  completeRetryAfter?: string;
};

export type KairoCall = {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
};

async function control(path: string, init?: RequestInit) {
  const response = await fetch(`${KAIRO_URL}/__control/${path}`, init);
  if (!response.ok) throw new Error(`kairo falso: ${path} respondeu ${response.status}`);
  return response;
}

// Substitui o estado inteiro; o registro de chamadas continua.
export async function setKairoState(state: KairoState) {
  await control("state", { method: "POST", body: JSON.stringify(state) });
}

export async function kairoCalls(): Promise<KairoCall[]> {
  return (await control("calls")).json() as Promise<KairoCall[]>;
}

export async function resetKairo() {
  await control("reset", { method: "POST" });
}

const CREATED_AT = "2026-11-01T12:00:00Z";

export function kairoTask(id: string, fields: Partial<KairoTask> = {}): KairoTask {
  return {
    id,
    title: id,
    description: null,
    dueDate: null,
    dueTime: null,
    listId: null,
    repeat: null,
    repeatUntil: null,
    completedAt: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    deletedAt: null,
    ...fields,
  };
}

export function kairoList(id: string, name: string): KairoList {
  return { id, name, createdAt: CREATED_AT, updatedAt: CREATED_AT, deletedAt: null };
}

export function kairoEvent(id: string, fields: Partial<KairoEvent> = {}): KairoEvent {
  return {
    id,
    title: id,
    description: null,
    location: null,
    allDay: false,
    startDate: "2026-11-26",
    startTime: "09:00",
    endDate: "2026-11-26",
    endTime: "10:00",
    repeat: null,
    repeatUntil: null,
    occurrenceDate: "2026-11-26",
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    deletedAt: null,
    ...fields,
  };
}
