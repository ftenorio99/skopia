"use client";

import Link from "next/link";

import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import { formatClockTime, formatTodayDate } from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";

import { NightWeather } from "./night-weather";

type NightModeLayerProps = {
  now: Date;
  weatherLocation: WeatherLocation | null;
  userId: string;
};

// Camada noturna (SPEC-25): relógio, data e clima resumido em baixo brilho, por cima do
// carrossel. O clima usa um runtime próprio, fora da pausa global do runtime principal.
export function NightModeLayer({ now, weatherLocation, userId }: NightModeLayerProps) {
  const time = formatClockTime(now);

  return (
    <section
      aria-label="Modo noturno"
      className="fixed inset-0 z-20 flex flex-col items-center justify-center gap-4 overflow-hidden bg-night-background pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-night-foreground"
    >
      <h2 className="sr-only">Modo noturno</h2>
      <time
        dateTime={time}
        className="font-mono text-[5rem] leading-none font-semibold tracking-tight tabular-nums"
      >
        {time}
      </time>
      <p className="text-xs tracking-[0.08em] text-night-muted uppercase">{formatTodayDate(now)}</p>

      {weatherLocation ? (
        <RefreshRuntimeProvider userId={userId}>
          <NightWeather location={weatherLocation} />
        </RefreshRuntimeProvider>
      ) : (
        <p className="text-sm text-night-muted">Local do clima não configurado.</p>
      )}

      <Link
        href="/settings"
        className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] inline-flex min-h-11 min-w-11 items-center justify-center rounded-base px-4 text-sm text-night-muted hover:text-night-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-night-foreground"
      >
        Configurações
      </Link>
    </section>
  );
}
