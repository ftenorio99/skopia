"use client";

import { useEffect, useRef, useState } from "react";

import { completeTaskAction, type CompleteTaskResult } from "@/app/tasks/actions";

// Prazo da confirmação, contado do primeiro toque (SPEC-16): o celular deitado na mesa não
// deixa a tarefa armada para sempre.
export const CONFIRM_WINDOW_MS = 4000;

type Phase = "idle" | "armed" | "pending";

type CompleteAction = (input: {
  id: string;
  dueDate: string | null;
}) => Promise<CompleteTaskResult>;

type CompleteTaskButtonProps = {
  task: { id: string; dueDate: string | null };
  // Chamado quando o kairo concluiu a tarefa, ou quando ele diz que a lista mudou (404).
  onCompleted: () => void;
  // Injetável para os testes; no app, é a Server Action.
  action?: CompleteAction;
};

type ErrorResult = Extract<CompleteTaskResult, { status: "error" }>;

// Texto exato de cada falha da tabela de SPEC-16. Qualquer código fora dela cai na mensagem
// genérica.
export function completionErrorMessage(result: ErrorResult): string {
  switch (result.code) {
    case "not_found":
      return "Esta tarefa mudou no kairo. A lista foi atualizada.";
    case "forbidden":
      return "O token do kairo não tem a permissão “leitura e conclusão”.";
    case "unauthorized":
      return "O kairo recusou o token.";
    case "rate_limited":
      return result.retryAfterSeconds === null
        ? "Limite de chamadas do kairo. Tente de novo em instantes."
        : `Limite de chamadas do kairo. Tente de novo em ${result.retryAfterSeconds} s.`;
    case "unavailable":
      return "O kairo não respondeu. Tente de novo.";
    case "not_configured":
      return "O kairo não está configurado no servidor.";
    default:
      return "Não foi possível concluir a tarefa.";
  }
}

const BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-base border border-border px-3 text-sm whitespace-nowrap hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

// Concluir em dois toques (SPEC-16): o primeiro marca a intenção, o segundo chama o kairo.
export function CompleteTaskButton({
  task,
  onCompleted,
  action = completeTaskAction,
}: CompleteTaskButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  // Guarda contra toques repetidos antes de o estado "Concluindo…" chegar à tela.
  const inFlight = useRef(false);

  // Sem segundo toque no prazo, a confirmação desarma sozinha.
  useEffect(() => {
    if (phase !== "armed") return;
    const timer = setTimeout(() => setPhase("idle"), CONFIRM_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  async function handleClick() {
    if (inFlight.current) return;

    if (phase === "idle") {
      setMessage(null);
      setPhase("armed");
      return;
    }
    if (phase !== "armed") return;

    inFlight.current = true;
    setPhase("pending");
    let result: CompleteTaskResult;
    try {
      result = await action({ id: task.id, dueDate: task.dueDate });
    } catch {
      result = { status: "error", code: "unknown", retryAfterSeconds: null };
    }
    inFlight.current = false;
    setPhase("idle");

    if (result.status === "completed") {
      onCompleted();
      return;
    }
    setMessage(completionErrorMessage(result));
    if (result.code === "not_found") onCompleted();
  }

  const label = phase === "armed" ? "Confirmar" : phase === "pending" ? "Concluindo…" : "Concluir";

  return (
    <div className="flex max-w-48 flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={phase === "pending"}
        className={BUTTON_CLASS}
      >
        {label}
      </button>
      {message && (
        <p role="alert" className="text-right text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
