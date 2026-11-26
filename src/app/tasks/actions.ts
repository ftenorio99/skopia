"use server";

import { requireSession } from "@/lib/auth/session";
import { getKairoClient } from "@/lib/kairo/client";
import { KairoError } from "@/lib/kairo/errors";
import type { KairoErrorCode } from "@/lib/kairo/types";

// Só o status e o código voltam ao navegador: nunca a tarefa do kairo, a mensagem ou o token
// (SPEC-16, ADR 0007). A lista se atualiza pela fonte, não por esta resposta.
export type CompleteTaskResult =
  | { status: "completed" }
  | { status: "error"; code: KairoErrorCode | "unknown"; retryAfterSeconds: number | null };

export type CompleteTaskInput = { id: string; dueDate: string | null };

function invalidInput(): CompleteTaskResult {
  return { status: "error", code: "invalid_request", retryAfterSeconds: null };
}

// Conclui a tarefa no kairo (SPEC-16). A sessão do skopia vem antes de tudo: sem ela a ação
// rejeita e o kairo não recebe chamada. Os argumentos chegam do navegador e são conferidos aqui.
export async function completeTaskAction(input: CompleteTaskInput): Promise<CompleteTaskResult> {
  await requireSession();

  if (typeof input !== "object" || input === null) return invalidInput();
  const { id, dueDate } = input;
  if (typeof id !== "string") return invalidInput();
  if (dueDate !== null && typeof dueDate !== "string") return invalidInput();

  try {
    await getKairoClient().completeTask(id, { dueDate });
    return { status: "completed" };
  } catch (error) {
    if (error instanceof KairoError) {
      return { status: "error", code: error.code, retryAfterSeconds: error.retryAfterSeconds };
    }
    return { status: "error", code: "unknown", retryAfterSeconds: null };
  }
}
