"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import {
  PRODUCTIVITY_COMMANDS_CLASS,
  PRODUCTIVITY_EMPTY_CLASS,
  PRODUCTIVITY_TAB_ACTIVE_CLASS,
  PRODUCTIVITY_TAB_INACTIVE_CLASS,
  V2_GHOST_LINK_CLASS,
} from "@/lib/cabine-v2/classes";
import { productivitySource } from "@/lib/productivity/source";
import type { ProductivitySnapshot, TimerKind } from "@/lib/productivity/types";
import { endsAtMs } from "@/lib/productivity/view";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { TabSuffix } from "./countdown-display";
import { PomodoroTab } from "./pomodoro-tab";
import { TimerTab } from "./timer-tab";
import { useExpired } from "./use-countdown";
import { useProductivityAction } from "./use-productivity-action";

const TABS: { id: TimerKind; label: string }[] = [
  { id: "pomodoro", label: "Pomodoro" },
  { id: "timer", label: "Timer" },
];

// A resposta mais nova do servidor, venha da busca do runtime ou de uma ação.
function newest(
  a: ProductivitySnapshot | undefined,
  b: ProductivitySnapshot | null,
): ProductivitySnapshot | undefined {
  if (!a) return b ?? undefined;
  if (!b) return a;
  return Date.parse(b.serverNow) >= Date.parse(a.serverNow) ? b : a;
}

// Painel Produtividade (SPEC-37): abas Pomodoro e Timer com o estado no servidor. A contagem
// roda no aparelho a partir do `endsAt`; a busca a cada 10 s traz o que outro aparelho mudou.
// No Cabine v2 (SPEC-68), com o anel do tempo que falta, o contador na fonte display e os
// controles grandes.
export function ProductivityPanel() {
  const { refresh, ...snapshot } = useSource(productivitySource);
  const [actionResult, setActionResult] = useState<ProductivitySnapshot | null>(null);
  const [tab, setTab] = useState<TimerKind>("pomodoro");
  // A resposta aparece na hora; a busca logo depois deixa o cache do runtime com o estado novo,
  // para recarregar a página não mostrar a leitura de antes da ação.
  const onActionResult = useCallback(
    (result: ProductivitySnapshot) => {
      setActionResult(result);
      refresh();
    },
    [refresh],
  );
  const { send, pending, failed } = useProductivityAction(onActionResult);
  const data = newest(snapshot.data, actionResult);
  const offset = data?.clockOffsetMs ?? 0;

  // Ao chegar a zero, uma busca só, para o servidor fechar a contagem e somar o foco.
  const onExpire = useCallback(() => refresh(), [refresh]);
  const expired = {
    pomodoro: useExpired(data ? endsAtMs(data.pomodoro) : null, offset, onExpire),
    timer: useExpired(data ? endsAtMs(data.timer) : null, offset, onExpire),
  };

  const sessionEnded = snapshot.error instanceof UnauthorizedError;

  // Barra de baixo: o estado da fonte e, sem sessão, "Sessão encerrada." com "Entrar".
  const footer = (
    <div
      data-testid="productivity-footer"
      className="relative z-10 flex min-h-11 min-w-0 flex-wrap items-center justify-end gap-x-2 px-3 [grid-area:foot]"
    >
      <SourceStatus snapshot={snapshot} palette="v2" />
      {sessionEnded && (
        <>
          <p role="alert" className="min-w-0 text-xs text-v2-danger">
            Sessão encerrada.
          </p>
          <Link href="/login" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
            Entrar
          </Link>
        </>
      )}
    </div>
  );

  return (
    <section
      aria-label="Produtividade"
      className={`relative flex h-full flex-col items-center justify-center overflow-hidden ${PANEL_FRAME_CLASS}`}
    >
      <h2 className="sr-only">Produtividade</h2>
      {data ? (
        // Paisagem: o mostrador à esquerda, na altura toda, e a coluna de comandos à direita
        // (abas, opções e controles, barra de baixo). Retrato: abas, mostrador, comandos e
        // barra empilhados. O `tabpanel` cobre a grade inteira como subgrade, para o mostrador
        // e os comandos da aba irem cada um para a sua área (SPEC-68, docs/design.md "Painel
        // Produtividade (Cabine v2)"); abas e barra ficam por cima dele.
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
            {TABS.map(({ id, label }) => {
              const selected = id === tab;
              const view = id === "pomodoro" ? data.pomodoro : data.timer;
              return (
                <button
                  key={id}
                  id={`productivity-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`productivity-panel-${id}`}
                  onClick={() => setTab(id)}
                  className={
                    selected ? PRODUCTIVITY_TAB_ACTIVE_CLASS : PRODUCTIVITY_TAB_INACTIVE_CLASS
                  }
                >
                  {label}
                  {!selected && (
                    <TabSuffix view={view} clockOffsetMs={offset} expired={expired[id]} />
                  )}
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
            {tab === "pomodoro" ? (
              <PomodoroTab
                view={data.pomodoro}
                durations={data.durations}
                clockOffsetMs={offset}
                expired={expired.pomodoro}
                pending={pending.pomodoro}
                failed={failed.pomodoro}
                send={send}
              />
            ) : (
              <TimerTab
                view={data.timer}
                clockOffsetMs={offset}
                expired={expired.timer}
                pending={pending.timer}
                failed={failed.timer}
                send={send}
              />
            )}
          </div>
          {footer}
        </div>
      ) : (
        <div className="flex w-full flex-1 flex-col items-center justify-center gap-3">
          {snapshot.error && !sessionEnded && (
            <div data-testid="productivity-empty" className={PRODUCTIVITY_EMPTY_CLASS}>
              <p className="text-sm text-v2-foreground">Produtividade indisponível.</p>
              <button
                type="button"
                onClick={refresh}
                className={`${V2_GHOST_LINK_CLASS} whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            </div>
          )}
          {footer}
        </div>
      )}
    </section>
  );
}
