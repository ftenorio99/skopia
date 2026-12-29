"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { useIsScifi } from "@/components/cabine-v2/identity-context";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { ScifiSpinner } from "@/components/scifi/lazy";
import { PRODUCTIVITY_EMPTY_CLASS, V2_GHOST_LINK_CLASS } from "@/lib/cabine-v2/classes";
import { productivitySource } from "@/lib/productivity/source";
import type { ProductivitySnapshot, TimerKind } from "@/lib/productivity/types";
import { endsAtMs } from "@/lib/productivity/view";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { TabSuffix } from "./countdown-display";
import { ProductivityLayout } from "./productivity-layout";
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

  const scifi = useIsScifi();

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
        <ProductivityLayout
          tab={tab}
          onTabChange={setTab}
          tabs={TABS.map(({ id, label }) => ({
            id,
            label,
            suffix: id !== tab && (
              <TabSuffix
                view={id === "pomodoro" ? data.pomodoro : data.timer}
                clockOffsetMs={offset}
                expired={expired[id]}
              />
            ),
          }))}
          footer={footer}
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
        </ProductivityLayout>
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
          {scifi && !snapshot.error && <ScifiSpinner />}
          {footer}
        </div>
      )}
    </section>
  );
}
