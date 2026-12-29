"use client";

import type { ReactNode } from "react";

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

export type HeaderStatusProps = {
  panelId: string;
  attentionRepos: readonly string[];
  weatherLocation: WeatherLocation | null;
};

type Render = (state: SourceState) => ReactNode;

// Do pior para o melhor: o cabeçalho mostra o estado mais grave entre as fontes do painel.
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

function OneSource({ source, render }: { source: Source<unknown>; render: Render }) {
  return render(usePassiveSource(source).state);
}

function TwoSources({ sources, render }: { sources: readonly Source<unknown>[]; render: Render }) {
  const [first, second] = sources;
  const states = [usePassiveSource(first).state, usePassiveSource(second).state];
  return render(worstState(states));
}

function ThreeSources({
  sources,
  render,
}: {
  sources: readonly Source<unknown>[];
  render: Render;
}) {
  const [first, second, third] = sources;
  const states = [
    usePassiveSource(first).state,
    usePassiveSource(second).state,
    usePassiveSource(third).state,
  ];
  return render(worstState(states));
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

// Estado das fontes de um painel para o cabeçalho das identidades com componentes próprios
// (SPEC-122, #130). Leitura passiva: não dispara busca, como os selos do trilho. Um componente por
// quantidade de fontes mantém a ordem dos hooks estável.
export function PanelSourceState({
  panelId,
  attentionRepos,
  weatherLocation,
  render,
}: HeaderStatusProps & { render: Render }) {
  const sources = panelSources(panelId, attentionRepos, weatherLocation);
  if (sources.length === 1) return <OneSource source={sources[0]} render={render} />;
  if (sources.length === 2) return <TwoSources sources={sources} render={render} />;
  if (sources.length === 3) return <ThreeSources sources={sources} render={render} />;
  return null;
}
