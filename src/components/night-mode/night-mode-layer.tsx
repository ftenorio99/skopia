"use client";

import Link from "next/link";

import { useKit } from "@/components/cabine-v2/kit";
import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import {
  NIGHT_BODY_CLASS,
  NIGHT_CLOCK_CLASS,
  NIGHT_DATE_CLASS,
  NIGHT_SEPARATOR_CLASS,
  NIGHT_SIDE_CLASS,
} from "@/lib/cabine-v2/classes";
import { formatClockTime, formatTodayDate } from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";

import { NightWeather } from "./night-weather";

type NightModeLayerProps = {
  now: Date;
  weatherLocation: WeatherLocation | null;
  userId: string;
};

// Camada noturna (SPEC-25, no Cabine v2 desde a SPEC-72): relógio dominante na fonte da
// identidade, data e clima resumido na escada de baixo brilho --v2-night-*, por cima do
// carrossel. O clima usa um runtime próprio, fora da pausa global do runtime principal.
export function NightModeLayer({ now, weatherLocation, userId }: NightModeLayerProps) {
  const time = formatClockTime(now);
  const kit = useKit();

  return (
    <section
      aria-label="Modo noturno"
      className="fixed inset-0 z-20 flex items-center justify-center overflow-hidden bg-v2-night-canvas pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-v2-night-foreground"
    >
      <h2 className="sr-only">Modo noturno</h2>
      <div className={NIGHT_BODY_CLASS}>
        <time dateTime={time} className={NIGHT_CLOCK_CLASS}>
          {kit?.NightDigits ? <kit.NightDigits text={time} /> : time}
        </time>
        <span
          aria-hidden="true"
          data-night-ornament="separator"
          className={NIGHT_SEPARATOR_CLASS}
        />
        <div data-testid="night-side" className={NIGHT_SIDE_CLASS}>
          <p className={NIGHT_DATE_CLASS}>{formatTodayDate(now)}</p>
          {weatherLocation ? (
            <RefreshRuntimeProvider userId={userId}>
              <NightWeather location={weatherLocation} />
            </RefreshRuntimeProvider>
          ) : (
            <p className="text-sm text-v2-night-muted">Local do clima não configurado.</p>
          )}
        </div>
      </div>

      <Link
        href="/settings"
        className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] inline-flex min-h-11 min-w-11 items-center justify-center rounded-v2-control px-4 text-sm text-v2-night-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-night-foreground"
      >
        Configurações
      </Link>
    </section>
  );
}
