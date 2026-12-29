"use client";

import type { ReactNode } from "react";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { EvaProductivityLayout } from "@/components/eva/lazy";
import { ScifiProductivityLayout } from "@/components/scifi/lazy";
import {
  PRODUCTIVITY_COMMANDS_CLASS,
  PRODUCTIVITY_TAB_ACTIVE_CLASS,
  PRODUCTIVITY_TAB_INACTIVE_CLASS,
} from "@/lib/cabine-v2/classes";
import type { TimerKind } from "@/lib/productivity/types";

export type ProductivityLayoutProps = {
  tab: TimerKind;
  onTabChange: (tab: TimerKind) => void;
  tabs: { id: TimerKind; label: string; suffix: ReactNode }[];
  // Barra de baixo, com o estado da fonte.
  footer: ReactNode;
  // Conteúdo da aba atual: o mostrador e os comandos.
  children: ReactNode;
};

// Paisagem: o mostrador à esquerda, na altura toda, e a coluna de comandos à direita
// (abas, opções e controles, barra de baixo). Retrato: abas, mostrador, comandos e
// barra empilhados. O `tabpanel` cobre a grade inteira como subgrade, para o mostrador
// e os comandos da aba irem cada um para a sua área (SPEC-68, docs/design.md "Painel
// Produtividade (Cabine v2)"); abas e barra ficam por cima dele.
export function ProductivityLayout(props: ProductivityLayoutProps) {
  const eva = useIsEva();
  const scifi = useIsScifi();
  if (eva) return <EvaProductivityLayout {...props} />;
  if (scifi) return <ScifiProductivityLayout {...props} />;
  const { tab, onTabChange, tabs, footer, children } = props;
  return (
    <div
      data-testid="productivity-layout"
      className="mx-auto grid h-full max-h-104 min-h-0 w-full max-w-4xl grid-cols-[minmax(0,1fr)_clamp(18rem,45%,24rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-x-4 gap-y-2 [grid-template-areas:'dial_tabs'_'dial_body'_'dial_foot'] ambient:gap-x-6 portrait:max-h-160 portrait:grid-cols-1 portrait:grid-rows-[auto_minmax(0,1fr)_auto_auto] portrait:gap-y-3 portrait:[grid-template-areas:'tabs'_'dial'_'body'_'foot']"
    >
      <div
        aria-hidden="true"
        data-testid="productivity-commands"
        className={`${PRODUCTIVITY_COMMANDS_CLASS} [grid-column:2] [grid-row:1/-1] portrait:[grid-column:1] portrait:[grid-row:3/5]`}
      />
      <div
        role="tablist"
        aria-label="Modos de produtividade"
        className="relative z-10 flex min-w-0 gap-1.5 px-3 pt-3 [grid-area:tabs] portrait:p-0"
      >
        {tabs.map(({ id, label, suffix }) => {
          const selected = id === tab;
          return (
            <button
              key={id}
              id={`productivity-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`productivity-panel-${id}`}
              onClick={() => onTabChange(id)}
              className={selected ? PRODUCTIVITY_TAB_ACTIVE_CLASS : PRODUCTIVITY_TAB_INACTIVE_CLASS}
            >
              {label}
              {suffix}
            </button>
          );
        })}
      </div>
      <div
        id={`productivity-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`productivity-tab-${tab}`}
        className="grid min-h-0 grid-cols-subgrid grid-rows-subgrid [grid-column:1/-1] [grid-row:1/-1]"
      >
        {children}
      </div>
      {footer}
    </div>
  );
}
