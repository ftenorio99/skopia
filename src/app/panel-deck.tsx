"use client";

import Link from "next/link";
import { useState } from "react";

import { Carousel, type Panel } from "@/components/carousel/carousel";
import { clampIndex } from "@/components/carousel/carousel-state";
import { NightModeLayer } from "@/components/night-mode/night-mode-layer";
import { NightModePause } from "@/components/night-mode/night-mode-pause";
import { useNightModeActive } from "@/components/night-mode/use-night-mode";
import { ProductivityAlertObserver } from "@/components/productivity/productivity-alert-observer";
import { PanelScope } from "@/components/runtime/panel-scope";
import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import { DEFAULT_NIGHT_MODE, type NightModeConfig } from "@/lib/preferences/night-mode";
import {
  DEFAULT_PRODUCTIVITY_ALERTS,
  type ProductivityAlertsConfig,
} from "@/lib/preferences/productivity-alerts";
import type { ProductivityResponse } from "@/lib/productivity/types";
import type { WeatherLocation } from "@/lib/preferences/weather-location";

import { GHOST_LINK_CLASS } from "./ghost-link";

type PanelDeckProps = {
  userId: string;
  panels: Panel[];
  // Posição do painel inicial, vinda do registro de painéis (SPEC-8).
  initialIndex?: number;
  // Preferências do modo noturno (SPEC-25); sem elas, o modo fica desligado.
  nightMode?: NightModeConfig;
  weatherLocation?: WeatherLocation | null;
  productivityAlerts?: ProductivityAlertsConfig;
  initialProductivity?: ProductivityResponse;
};

// Carrossel ligado ao runtime de atualização: só as fontes do painel atual atualizam. Com o
// modo noturno ativo, a camada cobre o carrossel e o runtime principal fica em pausa global.
export function PanelDeck({
  userId,
  panels,
  initialIndex = 0,
  nightMode = DEFAULT_NIGHT_MODE,
  weatherLocation = null,
  productivityAlerts = DEFAULT_PRODUCTIVITY_ALERTS,
  initialProductivity,
}: PanelDeckProps) {
  const [index, setIndex] = useState(() => clampIndex(initialIndex, panels.length));
  const { active, now } = useNightModeActive(nightMode);
  const productivityIndex = panels.findIndex((panel) => panel.id === "productivity");
  const isProductivityActive = panels[index]?.id === "productivity";

  const scoped = panels.map((panel, position) => ({
    ...panel,
    content: (
      <PanelScope panelId={panel.id} current={position === index} nightModeActive={active}>
        {panel.content}
      </PanelScope>
    ),
  }));

  return (
    <RefreshRuntimeProvider userId={userId} paused={active}>
      <NightModePause active={active} />
      <Carousel
        panels={scoped}
        initialIndex={initialIndex}
        activeIndex={index}
        onIndexChange={setIndex}
        keyboardEnabled={!active}
        inactive={active}
      />
      <ProductivityAlertObserver
        userId={userId}
        alertsConfig={productivityAlerts}
        isProductivityActive={isProductivityActive}
        nightModeActive={active}
        initialProductivity={initialProductivity}
        onOpenProductivity={productivityIndex >= 0 ? () => setIndex(productivityIndex) : undefined}
      />
      {active && now ? (
        <NightModeLayer now={now} weatherLocation={weatherLocation} userId={userId} />
      ) : (
        <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] z-20">
          <Link href="/settings" className={GHOST_LINK_CLASS}>
            Configurações
          </Link>
        </div>
      )}
    </RefreshRuntimeProvider>
  );
}
