"use client";

import { useEffect, useState } from "react";

import { usePassiveSource } from "@/components/runtime/use-source";
import { currentMonthInSaoPaulo } from "@/lib/agenda/calendar";
import { getAgendaSource } from "@/lib/agenda/source";
import { getAttentionSource } from "@/lib/attention/source";
import { railBadges, type RailBadges } from "@/lib/cabine-v2/rail-badges";
import { productivitySource } from "@/lib/productivity/source";
import { spotifySource } from "@/lib/spotify/source";
import { tasksSource } from "@/lib/tasks/source";

// Relógio dos selos: a cada segundo com o anel da Produtividade rodando (degraus de 1 s, como
// o anel do painel), e a cada 15 s no resto (janela da Agenda e idade do Spotify).
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

// Selos do trilho (SPEC-93, item 3) a partir da leitura passiva das fontes: nunca busca nada.
export function useRailBadges(attentionRepos: readonly string[]): RailBadges {
  const [fast, setFast] = useState(false);
  const now = useNow(fast ? 1_000 : 15_000);
  const attention = usePassiveSource(getAttentionSource(attentionRepos));
  const tasks = usePassiveSource(tasksSource);
  const agenda = usePassiveSource(getAgendaSource(currentMonthInSaoPaulo(new Date(now))));
  const productivity = usePassiveSource(productivitySource);
  const spotify = usePassiveSource(spotifySource);

  const badges = railBadges({ attention, tasks, agenda, productivity, spotify }, now);
  // Ajuste durante a renderização (padrão do React para estado derivado), sem efeito.
  const running = badges.productivity?.label.endsWith("rodando") ?? false;
  if (running !== fast) setFast(running);
  return badges;
}
