"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/cosmic-ui/button";
import { ButtonGroup, ButtonGroupItem } from "@/components/cosmic-ui/button-group";
import { Frame } from "@/components/cosmic-ui/frame";
import { HUD } from "@/components/cosmic-ui/paths";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "@/components/cosmic-ui/tabs";
import { ControlGlyph } from "@/components/productivity/control-icons";
import type { CommandButtonProps } from "@/components/productivity/controls";
import type { ProductivityLayoutProps } from "@/components/productivity/productivity-layout";
import type { TimerKind } from "@/lib/productivity/types";

import { CosmicDigits } from "./digits";
import { useEntrance } from "./use-entrance";

const SEGMENTS = 20;

// Abas do kit no lugar dos botões da Cabine, com a mesma grade: mostrador à esquerda e comandos à
// direita em paisagem, tudo empilhado em retrato.
export function CosmicProductivityLayout({
  tab,
  onTabChange,
  tabs,
  footer,
  children,
}: ProductivityLayoutProps) {
  return (
    <TabsRoot
      value={tab}
      onValueChange={(value) => onTabChange(value as TimerKind)}
      // As setas andam entre as abas, e não trocam de painel (o carrossel as ouve na janela).
      onKeyDown={(event) => {
        const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
        if (horizontal && (event.target as Element).closest("[role=tab]")) event.stopPropagation();
      }}
      data-testid="productivity-layout"
      className="cosmic-prod"
    >
      <TabsList aria-label="Modos de produtividade" className="cosmic-prod-tabs">
        {tabs.map(({ id, label, suffix }, index) => (
          <TabsTrigger key={id} value={id} last={index === tabs.length - 1}>
            {label}
            {suffix}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="cosmic-prod-panel">
        {children}
      </TabsContent>
      {footer}
    </TabsRoot>
  );
}

// Mostrador: o contador na moldura de HUD e 20 segmentos inclinados com o que falta, no desenho Slant do
// kit, que não tem barra de progresso. A barra é decorativa, como o anel das outras identidades.
export function CosmicDial({
  text,
  fraction,
  label,
  status,
}: {
  text: string;
  fraction: number;
  label: ReactNode;
  status?: ReactNode;
}) {
  const ref = useEntrance<HTMLDivElement>("stroke-n-fill");
  const lit = Math.ceil(fraction * SEGMENTS);
  return (
    <div ref={ref} data-testid="productivity-dial" className="cosmic-hud cosmic-dial">
      <Frame paths={HUD} />
      <div className="cosmic-dial-label">{label}</div>
      <p
        data-testid="productivity-clock"
        data-long={text.length > 5}
        className="cosmic-clock cosmic-dial-clock"
      >
        <CosmicDigits text={text} />
      </p>
      <div
        aria-hidden="true"
        data-testid="cosmic-segments"
        data-fraction={fraction.toFixed(4)}
        className="cosmic-segments"
      >
        {Array.from({ length: SEGMENTS }, (_, index) => (
          <span key={index} data-on={index < lit} />
        ))}
      </div>
      {status}
    </div>
  );
}

export function CosmicCommandButton({
  icon,
  primary = false,
  disabled,
  onClick,
  children,
}: CommandButtonProps) {
  return (
    <Button
      variant={primary ? "default" : "outline"}
      disabled={disabled}
      onClick={() => onClick()}
      className="flex-1"
    >
      <ControlGlyph icon={icon} />
      {children}
    </Button>
  );
}

// Fases do pomodoro e durações do timer: os mesmos botões com `aria-pressed` das outras identidades.
export function CosmicOptions({
  label,
  options,
  value,
  disabled,
  onSelect,
}: {
  label: string;
  options: readonly { value: string; content: ReactNode }[];
  value: string | null;
  disabled: boolean;
  onSelect: (value: string) => void;
}) {
  return (
    <ButtonGroup aria-label={label}>
      {options.map((option) => (
        <ButtonGroupItem
          key={option.value}
          aria-pressed={value === option.value}
          disabled={disabled}
          onClick={() => onSelect(option.value)}
        >
          {option.content}
        </ButtonGroupItem>
      ))}
    </ButtonGroup>
  );
}
