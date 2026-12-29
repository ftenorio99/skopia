"use client";

import { EvaStatusPlate } from "@/components/evangelion/status-plate";
import { usePassiveSource } from "@/components/runtime/use-source";
import { currentMonthInSaoPaulo } from "@/lib/agenda/calendar";
import { getAgendaSource } from "@/lib/agenda/source";
import { getAttentionSource } from "@/lib/attention/source";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { productivitySource } from "@/lib/productivity/source";
import type { Source } from "@/lib/runtime/define-source";
import type { SourceState } from "@/lib/runtime/runtime";
import { spotifySource } from "@/lib/spotify/source";
import { tasksSource } from "@/lib/tasks/source";
import { getWeatherSource } from "@/lib/weather/source";

import "./eva.css";
import { PANEL_KANJI, SOURCE_PLATES } from "./labels";

// Do pior para o melhor: a placa mostra o estado mais grave entre as fontes do painel.
const SEVERITY: readonly SourceState[] = [
  "unauthorized",
  "error",
  "stale",
  "loading",
  "paused",
  "ready",
];

export function worstState(states: readonly SourceState[]): SourceState {
  return SEVERITY.find((state) => states.includes(state)) ?? "ready";
}

function Plate({ state }: { state: SourceState }) {
  const plate = SOURCE_PLATES[state];
  return (
    <EvaStatusPlate
      // O estado de cada fonte já é anunciado pelo texto do painel ("Erro ao atualizar").
      live={false}
      aria-hidden="true"
      data-testid="eva-source-plate"
      data-state={state}
      tone={plate.tone}
      label={plate.label}
      labelJp={plate.kanji}
      className={plate.tone === "alert" ? "eva-blink" : undefined}
    />
  );
}

function OneSource({ source }: { source: Source<unknown> }) {
  return <Plate state={usePassiveSource(source).state} />;
}

function TwoSources({ first, second }: { first: Source<unknown>; second: Source<unknown> }) {
  const states = [usePassiveSource(first).state, usePassiveSource(second).state];
  return <Plate state={worstState(states)} />;
}

function ThreeSources({ sources }: { sources: readonly Source<unknown>[] }) {
  const [first, second, third] = sources;
  const states = [
    usePassiveSource(first).state,
    usePassiveSource(second).state,
    usePassiveSource(third).state,
  ];
  return <Plate state={worstState(states)} />;
}

// Fontes de cada painel; o Windy é um embed, sem fonte no runtime.
function panelSources(
  panelId: string,
  attentionRepos: readonly string[],
  weatherLocation: WeatherLocation | null,
): Source<unknown>[] {
  const agenda = getAgendaSource(currentMonthInSaoPaulo(new Date())) as Source<unknown>;
  const weather = weatherLocation ? [getWeatherSource(weatherLocation) as Source<unknown>] : [];
  switch (panelId) {
    case "today":
      return [agenda, tasksSource as Source<unknown>, ...weather];
    case "agenda":
      return [agenda];
    case "tasks":
      return [tasksSource as Source<unknown>];
    case "weather":
      return weather;
    case "productivity":
      return [productivitySource as Source<unknown>];
    case "spotify":
      return [spotifySource as Source<unknown>];
    case "attention":
      return [getAttentionSource(attentionRepos) as Source<unknown>];
    default:
      return [];
  }
}

// Kanji decorativo do painel e placa do estado das fontes no cabeçalho (SPEC-122). Leitura
// passiva: não dispara busca, como os selos do trilho. A `key` por quantidade de fontes mantém a
// ordem dos hooks estável dentro de cada componente.
export function EvaHeaderStatus({
  panelId,
  attentionRepos,
  weatherLocation,
}: {
  panelId: string;
  attentionRepos: readonly string[];
  weatherLocation: WeatherLocation | null;
}) {
  const sources = panelSources(panelId, attentionRepos, weatherLocation);
  const kanji = PANEL_KANJI[panelId];
  return (
    <div className="eva-header-status">
      {kanji && (
        <span aria-hidden="true" data-testid="eva-kanji" className="eva-kanji">
          {kanji}
        </span>
      )}
      {sources.length === 1 && <OneSource source={sources[0]} />}
      {sources.length === 2 && <TwoSources first={sources[0]} second={sources[1]} />}
      {sources.length === 3 && <ThreeSources sources={sources} />}
    </div>
  );
}
