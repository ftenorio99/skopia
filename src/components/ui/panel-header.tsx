"use client";

import type { ReactNode } from "react";

import { useKit } from "@/components/cabine-v2/kit";

type PanelHeaderProps = {
  // Título do painel atual; sem ele (lista vazia), só a marca.
  title?: string;
  // Estado da fonte do painel (`SourceStatus`), passado por cada painel quando migrar.
  status?: ReactNode;
  // Controles à direita, como a engrenagem de /settings.
  actions?: ReactNode;
};

// Cabeçalho do painel da Cabine v3 (SPEC-93, item 4): 40 px com a marca, o título truncado, o
// espaço do estado da fonte e as ações. Quem o posiciona é o shell.
export function PanelHeader({ title, status, actions }: PanelHeaderProps) {
  const kit = useKit();
  return (
    <div data-testid="panel-header" className="flex h-10 items-center gap-2">
      <p data-testid="shell-brand" className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <span className="shrink-0 text-[13px] font-semibold text-v2-muted">skopia</span>
        {title !== undefined && (
          <>
            <span className="shrink-0 text-[13px] text-v2-muted">/</span>
            <span className="min-w-0 truncate text-[15px] font-semibold text-v2-foreground precision:font-mono precision:tracking-[0.12em] precision:uppercase">
              {kit?.Title ? <kit.Title text={title} /> : title}
            </span>
          </>
        )}
      </p>
      {status !== undefined && <div className="flex shrink-0 items-center">{status}</div>}
      {/* A engrenagem de 44 px fica presa ao topo e passa 4 px da linha de 40 px. */}
      <div className="flex shrink-0 justify-end self-start">{actions}</div>
    </div>
  );
}
