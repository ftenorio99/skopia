"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

import { GearIcon } from "@/components/cabine-v2/icons";
import { IdentityProvider } from "@/components/cabine-v2/identity-context";
import { kitOf } from "@/components/cabine-v2/kit";
import { useRailBadges } from "@/components/cabine-v2/use-rail-badges";
import { Carousel, type Panel } from "@/components/carousel/carousel";
import { clampIndex } from "@/components/carousel/carousel-state";
import { NightModeLayer } from "@/components/night-mode/night-mode-layer";
import { NightModePause } from "@/components/night-mode/night-mode-pause";
import { useNightModeActive } from "@/components/night-mode/use-night-mode";
import { ProductivityAlertObserver } from "@/components/productivity/productivity-alert-observer";
import { PanelScope } from "@/components/runtime/panel-scope";
import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import { useKeepScreenOn } from "@/components/wake-lock/use-keep-screen-on";
import { useScreenWakeLock } from "@/components/wake-lock/use-screen-wake-lock";
import {
  DEFAULT_IDENTITY,
  DEFAULT_THEME,
  type Identity,
  type Theme,
} from "@/lib/preferences/options";
import { DEFAULT_NIGHT_MODE, type NightModeConfig } from "@/lib/preferences/night-mode";
import {
  DEFAULT_PRODUCTIVITY_ALERTS,
  type ProductivityAlertsConfig,
} from "@/lib/preferences/productivity-alerts";
import type { ProductivityResponse } from "@/lib/productivity/types";
import type { WeatherLocation } from "@/lib/preferences/weather-location";

// Engrenagem do shell (SPEC-64): link para /settings com alvo de 44 px e ícone sem texto visível.
const SETTINGS_LINK_CLASS =
  "flex size-11 items-center justify-center rounded-v2-control text-v2-muted hover:text-v2-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";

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
  // Repositórios da Central de Atenção, para o selo do trilho ler a mesma fonte do painel.
  attentionRepos?: readonly string[];
  // Identidade e tema ativos: algumas trocam os componentes de apresentação (ADR 0009).
  identity?: Identity;
  theme?: Theme;
};

// O carrossel com os selos do trilho (SPEC-93): fica dentro do provedor do runtime, que a leitura
// passiva das fontes usa.
function DeckCarousel({
  attentionRepos,
  ...props
}: ComponentProps<typeof Carousel> & { attentionRepos: readonly string[] }) {
  const badges = useRailBadges(attentionRepos);
  return <Carousel {...props} badges={badges} />;
}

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
  attentionRepos = [],
  identity = DEFAULT_IDENTITY,
  theme = DEFAULT_THEME,
}: PanelDeckProps) {
  const [index, setIndex] = useState(() => clampIndex(initialIndex, panels.length));
  const { active, now } = useNightModeActive(nightMode);
  // No horário do modo noturno, a tela pode apagar (#161).
  useScreenWakeLock(useKeepScreenOn() && !active);
  const productivityIndex = panels.findIndex((panel) => panel.id === "productivity");
  const isProductivityActive = panels[index]?.id === "productivity";

  // Identidades com componentes próprios mostram o estado das fontes no cabeçalho.
  const kit = kitOf(identity);

  const scoped = panels.map((panel, position) => ({
    ...panel,
    status: kit ? (
      <kit.HeaderStatus
        panelId={panel.id}
        attentionRepos={attentionRepos}
        weatherLocation={weatherLocation}
      />
    ) : (
      panel.status
    ),
    content: (
      <PanelScope panelId={panel.id} current={position === index} nightModeActive={active}>
        {panel.content}
      </PanelScope>
    ),
  }));

  return (
    <IdentityProvider
      identity={identity}
      theme={theme}
      alertSound={productivityAlerts.alertMode === "visual-sound"}
      userId={userId}
    >
      <RefreshRuntimeProvider userId={userId} paused={active}>
        <NightModePause active={active} />
        <DeckCarousel
          attentionRepos={attentionRepos}
          panels={scoped}
          initialIndex={initialIndex}
          activeIndex={index}
          onIndexChange={setIndex}
          keyboardEnabled={!active}
          inactive={active}
          actions={
            active && now ? undefined : (
              <Link href="/settings" aria-label="Configurações" className={SETTINGS_LINK_CLASS}>
                <GearIcon />
              </Link>
            )
          }
        />
        <ProductivityAlertObserver
          userId={userId}
          alertsConfig={productivityAlerts}
          isProductivityActive={isProductivityActive}
          nightModeActive={active}
          initialProductivity={initialProductivity}
          onOpenProductivity={
            productivityIndex >= 0 ? () => setIndex(productivityIndex) : undefined
          }
        />
        {active && now && (
          <NightModeLayer now={now} weatherLocation={weatherLocation} userId={userId} />
        )}
      </RefreshRuntimeProvider>
    </IdentityProvider>
  );
}
