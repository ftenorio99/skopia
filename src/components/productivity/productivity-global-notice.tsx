"use client";

import { V2_FOCUS_CLASS } from "@/lib/cabine-v2/classes";
import type { TimerKind } from "@/lib/productivity/types";

const LABELS: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Aviso discreto exibido sobre o carrossel quando uma conclusão ocorre fora do painel
// Produtividade (SPEC-38), no Cabine v2 desde a SPEC-68. Não troca de painel sozinho nem
// bloqueia a navegação.
export function ProductivityGlobalNotice({
  kinds,
  onOpen,
  onDismiss,
}: {
  kinds: readonly TimerKind[];
  onOpen?: () => void;
  onDismiss: () => void;
}) {
  if (kinds.length === 0) return null;

  const text = kinds.map((kind) => LABELS[kind]).join(" · ");

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-(--shell-notice-top) left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-v2-card border border-v2-border bg-v2-canvas px-3 py-1 text-sm text-v2-foreground"
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-v2-accent" />
      <span className="truncate">{text}</span>
      {onOpen && (
        <button
          type="button"
          onClick={onOpen}
          className={`inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-v2-accent ${V2_FOCUS_CLASS}`}
        >
          Abrir
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        className={`inline-flex min-h-11 shrink-0 items-center px-2 text-v2-muted mouse:hover:text-v2-foreground ${V2_FOCUS_CLASS}`}
      >
        Fechar
      </button>
    </div>
  );
}
