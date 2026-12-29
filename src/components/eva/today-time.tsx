"use client";

import type { ReactNode } from "react";

import { useIdentity } from "@/components/cabine-v2/identity-context";
import { FIELD_SKINS } from "@/components/evangelion/field-skin";
import { EvaHexField } from "@/components/evangelion/hex-field";
import { EvaSevenSeg } from "@/components/evangelion/seven-seg";
import { EvaStatTile } from "@/components/evangelion/stat-tile";
import { usePanelScope } from "@/components/runtime/panel-scope";
import { usePassiveSource } from "@/components/runtime/use-source";
import { WeatherIcon } from "@/components/weather/weather-icon";
import {
  formatClockTime,
  formatTimeZoneShortName,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import type { SourceState } from "@/lib/runtime/runtime";
import { todayInSaoPaulo } from "@/lib/tasks/group";
import { tasksSource } from "@/lib/tasks/source";
import { dayTasks } from "@/lib/today/day-tasks";
import type { WeatherResponse } from "@/lib/weather/types";

import "./eva.css";

// Coluna do tempo do Hoje (SPEC-122): o relógio em 7 segmentos sobre o Hex Field, que rompe em
// vermelho com tarefa atrasada, o clima e os outros fusos em Stat Tiles.
export function EvaTodayTime({
  now,
  time,
  date,
  clocks,
  children,
}: {
  now: Date | null;
  time: string;
  date: string;
  clocks: readonly ClockConfig[];
  // Clima resumido, que tem os próprios estados.
  children: ReactNode;
}) {
  const { theme } = useIdentity();
  const scope = usePanelScope();
  const paused = scope !== null && (!scope.current || scope.nightModeActive === true);
  const { data } = usePassiveSource(tasksSource);
  const overdue =
    now !== null &&
    data !== undefined &&
    dayTasks(data.tasks, todayInSaoPaulo(now)).some((task) => task.due === "overdue");

  return (
    <div data-testid="today-time" className="eva-time">
      <div data-testid="today-clock-module" className="eva-clock">
        <EvaHexField
          mode={overdue ? "breach" : "operation"}
          skin={FIELD_SKINS[theme]}
          paused={paused}
          className="eva-clock-field"
        />
        <time dateTime={now ? time : undefined} className="eva-clock-time">
          <span className="sr-only">{time}</span>
          <EvaSevenSeg text={time} className="eva-seg" />
        </time>
        <p className="eva-clock-date">{date}</p>
      </div>
      {children}
      {clocks.length > 0 && (
        <ul aria-label="Relógios de outros fusos" data-count={clocks.length} className="eva-clocks">
          {clocks.map((clock, index) => {
            const local = now ? formatClockTime(now, clock.timeZone) : "--:--";
            return (
              <li key={`${clock.timeZone}-${index}`} className="min-w-0">
                <EvaStatTile
                  label={clock.label ?? formatTimeZoneShortName(clock.timeZone)}
                  value={<time dateTime={now ? local : undefined}>{local}</time>}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Clima resumido num Stat Tile, com os mesmos dados e avisos da linha das outras identidades.
export function EvaWeatherTile({
  location,
  data,
  state,
}: {
  location: WeatherLocation;
  data: WeatherResponse;
  state: SourceState;
}) {
  const tone = state === "error" ? "alert" : state === "stale" ? "warn" : "default";
  return (
    <EvaStatTile
      data-testid="eva-weather"
      className="eva-weather"
      tone={tone}
      label={location.name}
      value={
        <>
          <WeatherIcon condition={data.current.condition} className="eva-weather-icon" />
          {data.current.temperature}°
        </>
      }
      unit={
        <>
          <span>↓ {data.today.min}°</span> <span>↑ {data.today.max}°</span>
          {state === "stale" && <span> Desatualizado</span>}
          {state === "error" && <span> Erro ao atualizar</span>}
        </>
      }
    />
  );
}
