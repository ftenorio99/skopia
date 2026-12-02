"use client";

import type { TimerKind } from "@/lib/productivity/types";

const LABELS: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Aviso discreto exibido sobre o carrossel quando uma conclusão ocorre fora do painel
// Produtividade (SPEC-38). Não troca de painel sozinho nem bloqueia a navegação.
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
      className="fixed top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 z-20 flex max-w-[calc(100%-10rem)] -translate-x-1/2 items-center gap-2 rounded-card border border-border bg-card px-3 py-1 text-sm text-foreground"
    >
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-accent" />
      <span className="truncate">{text}</span>
      {onOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-accent hover:opacity-90 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Abrir
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        className="inline-flex min-h-11 shrink-0 items-center px-2 text-muted-foreground hover:text-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Fechar
      </button>
    </div>
  );
}
