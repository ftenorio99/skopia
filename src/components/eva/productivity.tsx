"use client";

import { Button } from "@ui-sdk/react/button";
import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import type { ReactNode } from "react";

import { EvaMeter } from "@/components/evangelion/meter";
import { EvaSevenSeg } from "@/components/evangelion/seven-seg";
import { ControlGlyph } from "@/components/productivity/control-icons";
import type { CommandButtonProps } from "@/components/productivity/controls";
import type { ProductivityLayoutProps } from "@/components/productivity/productivity-layout";
import type { TimerKind } from "@/lib/productivity/types";

import "./eva.css";

const METER_CELLS = 24;

// Abas do kit no lugar dos botões da Cabine, com a mesma grade: mostrador à esquerda e comandos à
// direita em paisagem, tudo empilhado em retrato.
export function EvaProductivityLayout({
  tab,
  onTabChange,
  tabs,
  footer,
  children,
}: ProductivityLayoutProps) {
  return (
    <Tabs
      value={tab}
      onValueChange={(value: string | null) => {
        if (value) onTabChange(value as TimerKind);
      }}
      // As setas andam entre as abas e entre as opções, e não trocam de painel (o carrossel as ouve
      // na janela). Nos outros controles, continuam trocando de painel.
      onKeyDown={(event) => {
        const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
        if (horizontal && (event.target as Element).closest("[role=tab], [role=radio]")) {
          event.stopPropagation();
        }
      }}
      data-testid="productivity-layout"
      className="eva-prod"
    >
      <div aria-hidden="true" data-testid="productivity-commands" className="eva-prod-commands" />
      <TabsList aria-label="Modos de produtividade" className="eu-tablist eva-prod-tabs">
        {tabs.map(({ id, label, suffix }) => (
          <TabsTab key={id} value={id} className="eu-tab">
            <span>
              {label}
              {suffix}
            </span>
          </TabsTab>
        ))}
      </TabsList>
      <TabsPanel value={tab} className="eva-prod-panel">
        {children}
      </TabsPanel>
      {footer}
    </Tabs>
  );
}

// Mostrador: o contador em 7 segmentos e o Meter em células com o que falta. O Meter é
// decorativo, como o anel das outras identidades: o contador carrega a informação.
export function EvaDial({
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
  const tone = fraction <= 0.1 ? "red" : fraction <= 0.25 ? "amber" : "mint";
  return (
    <div data-testid="productivity-dial" className="eva-dial">
      <div className="eva-dial-head">{label}</div>
      <p data-testid="productivity-clock" className="eva-dial-clock">
        <span className="sr-only">{text}</span>
        <EvaSevenSeg text={text} className="eva-seg" />
      </p>
      <div aria-hidden="true" data-testid="eva-meter" data-fraction={fraction.toFixed(4)}>
        <EvaMeter
          value={fraction * 100}
          segments={METER_CELLS}
          size="lg"
          tone={tone}
          aria-label="Tempo restante"
        />
      </div>
      {status}
    </div>
  );
}

export function EvaCommandButton({
  icon,
  primary = false,
  disabled,
  onClick,
  children,
}: CommandButtonProps) {
  return (
    <Button
      type="button"
      disabled={disabled}
      onClick={() => onClick()}
      className="eu-btn eva-command"
      data-variant={primary ? "primary" : undefined}
    >
      <ControlGlyph icon={icon} />
      {children}
    </Button>
  );
}

export function EvaOptions({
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
    <SegmentedControl
      aria-label={label}
      value={value}
      disabled={disabled}
      onValueChange={(selected: string | null) => {
        if (selected !== null) onSelect(selected);
      }}
      className="eu-seg eva-options"
    >
      {options.map((option) => (
        <SegmentedControlItem key={option.value} value={option.value} className="eu-seg-item">
          {option.content}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
