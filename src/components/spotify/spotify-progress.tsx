"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { useIsEva } from "@/components/cabine-v2/identity-context";
import { EvaTrackWave } from "@/components/eva/lazy";
import { usePanelScope } from "@/components/runtime/panel-scope";
import { formatTrackTime, livePosition, progressFraction } from "@/lib/spotify/progress";

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function pageVisible() {
  return document.visibilityState === "visible";
}

const TICKS = [10, 20, 30, 40, 50, 60, 70, 80, 90];

// Progresso vivo (SPEC-66): a posição informada pelo Spotify mais o tempo passado no aparelho
// desde a resposta, redesenhada a cada virada de segundo só tocando, com o painel atual, a aba
// visível e fora do modo noturno. A barra e o tempo decorrido saem do mesmo número, em degraus
// de 1 s, sem transição. Cada resposta nova (novo `fetchedAt` ou `progressMs`) recoloca a posição.
export function SpotifyProgress({
  progressMs,
  durationMs,
  fetchedAt,
  playing,
}: {
  progressMs: number;
  durationMs: number;
  fetchedAt: number | undefined;
  playing: boolean;
}) {
  const eva = useIsEva();
  const scope = usePanelScope();
  const visible = useSyncExternalStore(subscribeVisibility, pageVisible, () => false);
  const ticking = playing && visible && (scope?.current ?? true) && !scope?.nightModeActive;
  // Instante da última leitura do relógio: só avança no tique, para a posição ficar congelada
  // enquanto o relógio local não roda.
  const [now, setNow] = useState(() => fetchedAt ?? 0);
  const [source, setSource] = useState({ progressMs, fetchedAt });
  if (source.progressMs !== progressMs || source.fetchedAt !== fetchedAt) {
    setSource({ progressMs, fetchedAt });
    setNow(fetchedAt ?? 0);
  }

  const position = livePosition(progressMs, durationMs, fetchedAt, now, playing);
  const shown = Math.floor(position / 1000) * 1000;

  useEffect(() => {
    if (!ticking) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const current = livePosition(progressMs, durationMs, fetchedAt, Date.now(), true);
      if (current >= durationMs) {
        setNow(Date.now());
        return;
      }
      timer = setTimeout(
        () => {
          setNow(Date.now());
          schedule();
        },
        1000 - (current % 1000),
      );
    }
    // Ao voltar a rodar, alcança o relógio de uma vez e segue nas viradas de segundo.
    timer = setTimeout(() => {
      setNow(Date.now());
      schedule();
    }, 0);
    return () => clearTimeout(timer);
  }, [ticking, progressMs, durationMs, fetchedAt]);

  const fraction = progressFraction(shown, durationMs);
  const percent = `${(fraction * 100).toFixed(2)}%`;

  return (
    <div
      data-testid="spotify-progress"
      data-ticking={ticking ? "true" : "false"}
      className="flex min-w-0 flex-col gap-1 [grid-area:progress]"
    >
      {eva && <EvaTrackWave fraction={fraction} ticking={ticking} />}
      <div
        aria-hidden="true"
        data-testid="spotify-progress-track"
        className="relative h-1 w-full rounded-full bg-v2-border precision:rounded-none cockpit:h-1.5"
      >
        <div
          data-testid="spotify-progress-fill"
          className="absolute inset-y-0 left-0 rounded-full bg-v2-accent precision:rounded-none"
          style={{ width: percent }}
        />
        {/* Marcas a cada 10% no `precision`, como uma régua. */}
        {TICKS.map((tick) => (
          <span
            key={tick}
            className="absolute -top-1 hidden h-3 w-px bg-v2-border precision:block"
            style={{ left: `${tick}%` }}
          />
        ))}
        {/* Ponto na posição, só no `ambient`. */}
        <span
          data-testid="spotify-progress-dot"
          className="absolute top-1/2 hidden size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-v2-accent ambient:block"
          style={{ left: percent }}
        />
      </div>
      <div className="flex justify-between font-mono text-xs text-v2-muted tabular-nums">
        <span data-testid="spotify-progress-elapsed">{formatTrackTime(shown)}</span>
        <span>{formatTrackTime(durationMs)}</span>
      </div>
    </div>
  );
}
