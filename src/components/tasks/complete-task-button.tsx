"use client";

import { useEffect, useRef, useState } from "react";

import { completeTaskAction, type CompleteTaskResult } from "@/app/tasks/actions";
import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { EvaTaskConnector } from "@/components/eva/lazy";
import { ScifiTaskCheck } from "@/components/scifi/lazy";
import { TASKS_COMPLETE_CLASS } from "@/lib/cabine-v2/classes";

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

// Ícone decorativo de cada estado: círculo vazio; marca de verificação quando armado.
function CompleteIcon({ armed }: { armed: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="8" cy="8" r="6.25" />
      {armed && <path d="M5.25 8.25l1.875 1.875L10.75 6.25" strokeWidth="2" />}
    </svg>
  );
}

const CONNECTOR_STATE = { idle: "severed", armed: "contact", pending: "seated" } as const;

// Concluir em dois toques (SPEC-16): o primeiro marca a intenção, o segundo chama o kairo.
export function CompleteTaskButton({
  task,
  onCompleted,
  action = completeTaskAction,
}: CompleteTaskButtonProps) {
  const eva = useIsEva();
  const scifi = useIsScifi();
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

  // `contents`: o botão e a mensagem viram filhos do item, que põe a mensagem numa linha
  // própria, em toda a largura (SPEC-70).
  return (
    <div className="contents">
      <button
        type="button"
        onClick={handleClick}
        disabled={phase === "pending"}
        className={TASKS_COMPLETE_CLASS[phase]}
      >
        {eva ? (
          <EvaTaskConnector state={CONNECTOR_STATE[phase]} />
        ) : scifi ? (
          <ScifiTaskCheck checked={phase !== "idle"} />
        ) : (
          <CompleteIcon armed={phase === "armed"} />
        )}
        {label}
      </button>
      {message && (
        <p role="alert" className="order-last basis-full text-xs text-v2-danger">
          {message}
        </p>
      )}
    </div>
  );
}
