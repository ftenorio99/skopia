import type { ReactNode } from "react";

import { PRODUCTIVITY_LABEL_CLASS } from "@/lib/cabine-v2/classes";

// Peças comuns às abas Pomodoro e Timer no Cabine v2 (SPEC-68).

// Rótulo dentro do anel: a fase, "Timer" ou "Concluído" (este em --v2-accent).
export function DialLabel({ completed, children }: { completed: boolean; children: ReactNode }) {
  return (
    <p className={`${PRODUCTIVITY_LABEL_CLASS} ${completed ? "text-v2-accent" : "text-v2-muted"}`}>
      {children}
    </p>
  );
}

// Opções, controles e a falha de ação, na área `body` da grade do painel, acima da barra de
// baixo.
export function CommandsBody({ children }: { children: ReactNode }) {
  return (
    <div
      data-testid="productivity-body"
      className="flex min-h-0 min-w-0 flex-col justify-center gap-3 px-3 [grid-area:body] portrait:pt-3 landscape:gap-[clamp(8px,3cqh,12px)]"
    >
      {children}
    </div>
  );
}

export function ActionError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-center text-xs text-v2-danger">
      {children}
    </p>
  );
}
