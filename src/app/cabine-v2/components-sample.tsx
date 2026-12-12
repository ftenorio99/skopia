"use client";

import { useState } from "react";

import { Card } from "@/components/ui/card";
import { HeroNumeral } from "@/components/ui/hero-numeral";
import { NavRail, type NavRailItem } from "@/components/ui/nav-rail";
import { Pager } from "@/components/ui/pager";
import { PanelHeader } from "@/components/ui/panel-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusBadge } from "@/components/ui/status-badge";

// Trilho de amostra com todos os selos ao mesmo tempo (SPEC-93, estados das telas).
const RAIL_ITEMS: NavRailItem[] = [
  { id: "today", title: "Hoje", icon: "today" },
  {
    id: "agenda",
    title: "Agenda",
    icon: "agenda",
    badge: { badge: { kind: "soon" }, label: "compromisso em 28 min" },
  },
  {
    id: "tasks",
    title: "Tarefas",
    icon: "tasks",
    badge: { badge: { kind: "overdue" }, label: "2 atrasadas" },
  },
  { id: "weather", title: "Clima", icon: "weather" },
  {
    id: "productivity",
    title: "Produtividade",
    icon: "productivity",
    badge: { badge: { kind: "progress", fraction: 0.6 }, label: "foco rodando" },
  },
  {
    id: "spotify",
    title: "Spotify",
    icon: "spotify",
    badge: { badge: { kind: "playing" }, label: "tocando" },
  },
  { id: "windy", title: "Mapa Windy", icon: "windy" },
  {
    id: "attention",
    title: "Atenção",
    icon: "attention",
    badge: { badge: { kind: "count", text: "7" }, label: "7 pedem você" },
  },
];

const FILTERS = [
  { value: "attention", label: "Pedem você", count: 7 },
  { value: "progress", label: "Em andamento", count: 3 },
  { value: "done", label: "Feitos" },
] as const;

// Componentes compartilhados da Cabine v3 (src/components/ui/, SPEC-93) dentro de cada amostra.
// O trilho é `fixed`: a caixa com `transform` vira o bloco de contenção dele.
export function ComponentsSample() {
  const [rail, setRail] = useState(0);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("attention");
  const [page, setPage] = useState(1);

  return (
    <div aria-label="Componentes da Cabine v3" className="flex flex-col gap-3">
      <div
        data-testid="sample-shell"
        className="relative h-[388px] transform-gpu overflow-hidden rounded-v2-control border border-v2-border bg-v2-canvas"
      >
        <NavRail items={RAIL_ITEMS} currentIndex={rail} onSelect={setRail} />
        <div className="pr-3 pl-3 min-[600px]:pl-16">
          <PanelHeader title={RAIL_ITEMS[rail].title} />
          <HeroNumeral value="14:32" size="m" label="Sexta, 11 de dezembro" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge level="critical">CI falhou</StatusBadge>
        <StatusBadge level="action">Pede revisão</StatusBadge>
        <StatusBadge level="info">Em andamento</StatusBadge>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <HeroNumeral value="7" size="s" label="Pedem você" />
        <HeroNumeral value="18" size="s" unit="°C" />
      </div>
      <SegmentedControl
        label="Filtro de amostra"
        options={FILTERS}
        value={filter}
        onChange={setFilter}
      />
      <Pager
        page={page}
        pageCount={3}
        onPrevious={() => setPage((value) => Math.max(1, value - 1))}
        onNext={() => setPage((value) => Math.min(3, value + 1))}
      />
      <Card className="p-3 text-sm">Card: superfície com o fio e o raio da identidade.</Card>
    </div>
  );
}
