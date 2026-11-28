"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { GHOST_LINK_CLASS } from "@/app/ghost-link";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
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

const TAB_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-base px-4 text-sm whitespace-nowrap focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring";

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

  return (
    <section
      aria-label="Produtividade"
      className="relative flex h-full flex-col justify-center overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]"
    >
      <h2 className="sr-only">Produtividade</h2>
      <div className="mx-auto flex h-full max-h-120 w-full max-w-2xl flex-col gap-3">
        {data ? (
          <>
            <div role="tablist" aria-label="Modos de produtividade" className="flex gap-1">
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
                    className={`${TAB_CLASS} ${selected ? "bg-muted text-accent" : "text-muted-foreground hover:text-foreground"}`}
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
              className="flex min-h-0 flex-1 flex-col justify-center"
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
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            {snapshot.error && !sessionEnded && (
              <>
                <p className="text-sm text-muted-foreground">Produtividade indisponível.</p>
                <button
                  type="button"
                  onClick={refresh}
                  className={`${GHOST_LINK_CLASS} whitespace-nowrap`}
                >
                  Tentar de novo
                </button>
              </>
            )}
          </div>
        )}

        <div className="flex min-h-11 items-center justify-end gap-2">
          <SourceStatus snapshot={snapshot} />
          {sessionEnded && (
            <>
              <p role="alert" className="text-sm text-destructive">
                Sessão encerrada.
              </p>
              <Link href="/login" className={`${GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
