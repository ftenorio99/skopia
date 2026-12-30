"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/sketchbook-ui/button";
import { Card } from "@/components/sketchbook-ui/card";
import { Checkbox } from "@/components/sketchbook-ui/checkbox";
import { Progress } from "@/components/sketchbook-ui/progress";
import { Skeleton } from "@/components/sketchbook-ui/skeleton";
import { Spinner } from "@/components/sketchbook-ui/spinner";
import {
  PillGroup,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/sketchbook-ui/tabs";
import { ControlGlyph } from "@/components/productivity/control-icons";
import type { CommandButtonProps } from "@/components/productivity/controls";
import type { ProductivityLayoutProps } from "@/components/productivity/productivity-layout";
import type { TimerKind } from "@/lib/productivity/types";

import { SketchDigits } from "./digits";

// Abas do kit no lugar dos botões da Cabine, com a mesma grade: mostrador à esquerda e comandos à
// direita em paisagem, tudo empilhado em retrato.
export function SketchProductivityLayout({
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
      className="sketch-prod"
    >
      <TabsList aria-label="Modos de produtividade" className="sketch-prod-tabs">
        {tabs.map(({ id, label, suffix }) => (
          <TabsTrigger key={id} value={id}>
            <span>
              {label}
              {suffix}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="sketch-prod-panel" tabIndex={-1}>
        {children}
      </TabsContent>
      {footer}
    </Tabs>
  );
}

// Mostrador: o contador com a barra rabiscada do kit embaixo, com o que falta. A barra é decorativa, como o anel das
// outras identidades: o contador carrega a informação.
export function SketchDial({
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
    <Card data-testid="productivity-dial" className="sketch-dial">
      {label}
      <p data-testid="productivity-clock" data-long={text.length > 5} className="sketch-dial-clock">
        <SketchDigits text={text} />
      </p>
      <Progress fraction={fraction} />
      {status}
    </Card>
  );
}

// As quatro sessões de foco do ciclo, nas caixas do kit: marcadas nas concluídas. O risco só se desenha na que acaba de
// terminar, e não ao abrir o painel.
export function SketchSessionSteps({ filled }: { filled: number }) {
  const [state, setState] = useState({ filled, drawn: -1 });
  if (state.filled !== filled) {
    setState({ filled, drawn: filled > state.filled ? filled - 1 : -1 });
  }
  return (
    <span aria-hidden="true" data-testid="sketch-sessions" className="sketch-sessions">
      {[0, 1, 2, 3].map((index) => (
        <Checkbox key={index} checked={index < filled} draw={index === state.drawn} />
      ))}
    </span>
  );
}

export function SketchCommandButton({
  icon,
  primary = false,
  disabled,
  onClick,
  children,
}: CommandButtonProps) {
  return (
    <Button
      variant={primary ? "primary" : "default"}
      disabled={disabled}
      onClick={() => onClick()}
      className="flex-1"
    >
      <ControlGlyph icon={icon} />
      {children}
    </Button>
  );
}

// Fases do pomodoro e durações do timer. As setas andam entre as opções: o carrossel ignora as de um campo.
export function SketchOptions({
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
    <PillGroup
      label={label}
      options={options}
      value={value}
      disabled={disabled}
      onChange={onSelect}
    />
  );
}

// Lugar do mostrador enquanto a primeira resposta não chega.
export function SketchLoader() {
  return (
    <Card data-testid="sketch-loader" className="sketch-loader">
      <Spinner />
      <Skeleton style={{ width: "100%" }} />
      <Skeleton style={{ width: "70%" }} />
    </Card>
  );
}
