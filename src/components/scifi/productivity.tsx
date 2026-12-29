"use client";

import type { ComponentProps, ReactNode } from "react";

import { ControlGlyph } from "@/components/productivity/control-icons";
import type { CommandButtonProps } from "@/components/productivity/controls";
import type { ProductivityLayoutProps } from "@/components/productivity/productivity-layout";
import { Button } from "@/components/scificn/button";
import { Panel, PanelHeader } from "@/components/scificn/panel";
import { Progress } from "@/components/scificn/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/scificn/tabs";
import type { TimerKind } from "@/lib/productivity/types";

// Abas do kit no lugar dos botões da Cabine, com a mesma grade: mostrador à esquerda e comandos à
// direita em paisagem, tudo empilhado em retrato.
export function ScifiProductivityLayout({
  tab,
  onTabChange,
  tabs,
  footer,
  children,
}: ProductivityLayoutProps) {
  return (
    <Tabs
      value={tab}
      onValueChange={(value) => onTabChange(value as TimerKind)}
      activationMode="manual"
      // As setas andam entre as abas, e não trocam de painel (o carrossel as ouve na janela).
      onKeyDown={(event) => {
        const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
        if (horizontal && (event.target as Element).closest("[role=tab]")) event.stopPropagation();
      }}
      data-testid="productivity-layout"
      className="scifi-prod"
    >
      <TabsList aria-label="Modos de produtividade" className="scifi-prod-tabs">
        {tabs.map(({ id, label, suffix }) => (
          <TabsTrigger key={id} value={id} className="flex-1">
            <span>
              {label}
              {suffix}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="scifi-prod-panel" tabIndex={-1}>
        {children}
      </TabsContent>
      {footer}
    </Tabs>
  );
}

// Mostrador: o contador no Panel com linhas de varredura e a barra do kit com o que falta. A barra é
// decorativa, como o anel das outras identidades: o contador carrega a informação.
export function ScifiDial({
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
  return (
    <Panel notch="lg" scanlines data-testid="productivity-dial" className="scifi-dial">
      <PanelHeader className="sf-font">{label}</PanelHeader>
      <div className="scifi-dial-body">
        <p
          data-testid="productivity-clock"
          data-long={text.length > 5}
          className="scifi-digits scifi-dial-clock"
        >
          {text}
        </p>
        <div
          aria-hidden="true"
          data-testid="scifi-progress"
          data-fraction={fraction.toFixed(4)}
          className="scifi-progress"
        >
          <Progress value={fraction * 100} />
        </div>
        {status}
      </div>
    </Panel>
  );
}

export function ScifiCommandButton({
  icon,
  primary = false,
  disabled,
  onClick,
  children,
}: CommandButtonProps) {
  return (
    <Button
      size="LG"
      variant={primary ? "EXEC" : icon === "reset" ? "ABORT" : "OUTLINE"}
      disabled={disabled}
      onClick={() => onClick()}
      className="flex-1"
    >
      <ControlGlyph icon={icon} />
      {children}
    </Button>
  );
}

// Fase do pomodoro ou duração do timer: o mesmo botão com `aria-pressed` das outras identidades.
export function ScifiOption(props: ComponentProps<"button">) {
  return <Button {...props} className="scifi-option" />;
}
