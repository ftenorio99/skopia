"use client";

import { useState } from "react";

import { Carousel, type Panel } from "@/components/carousel/carousel";
import { clampIndex } from "@/components/carousel/carousel-state";
import { PanelScope } from "@/components/runtime/panel-scope";
import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";

type PanelDeckProps = {
  userId: string;
  panels: Panel[];
  // Posição do painel inicial, vinda do registro de painéis (SPEC-8).
  initialIndex?: number;
};

// Carrossel ligado ao runtime de atualização: só as fontes do painel atual atualizam.
export function PanelDeck({ userId, panels, initialIndex = 0 }: PanelDeckProps) {
  const [index, setIndex] = useState(() => clampIndex(initialIndex, panels.length));

  const scoped = panels.map((panel, position) => ({
    ...panel,
    content: (
      <PanelScope panelId={panel.id} current={position === index}>
        {panel.content}
      </PanelScope>
    ),
  }));

  return (
    <RefreshRuntimeProvider userId={userId}>
      <Carousel panels={scoped} initialIndex={initialIndex} onIndexChange={setIndex} />
    </RefreshRuntimeProvider>
  );
}
