"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/neobrutalism/button";
import { Card } from "@/components/neobrutalism/card";
import { Progress } from "@/components/neobrutalism/progress";
import { Skeleton } from "@/components/neobrutalism/skeleton";
import { Star } from "@/components/neobrutalism/star";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/neobrutalism/tabs";
import { ToggleGroup } from "@/components/neobrutalism/toggle-group";
import { ControlGlyph } from "@/components/productivity/control-icons";
import type { CommandButtonProps } from "@/components/productivity/controls";
import type { ProductivityLayoutProps } from "@/components/productivity/productivity-layout";
import type { TimerKind } from "@/lib/productivity/types";

import { NeobrutalDigits } from "./digits";

// Abas do kit no lugar dos botões da Cabine, com a mesma grade: mostrador à esquerda e comandos à
// direita em paisagem, tudo empilhado em retrato.
export function NeobrutalProductivityLayout({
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
      className="neobrutal-prod"
    >
      <TabsList aria-label="Modos de produtividade" className="neobrutal-prod-tabs">
        {tabs.map(({ id, label, suffix }) => (
          <TabsTrigger key={id} value={id}>
            <span>
              {label}
              {suffix}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="neobrutal-prod-panel" tabIndex={-1}>
        {children}
      </TabsContent>
      {footer}
    </Tabs>
  );
}

// Mostrador: o contador com a barra Progress do kit embaixo, com o que falta. A barra é decorativa, como o anel das
// outras identidades: o contador carrega a informação.
export function NeobrutalDial({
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
    <Card data-testid="productivity-dial" className="neobrutal-dial">
      {label}
      <p
        data-testid="productivity-clock"
        data-long={text.length > 5}
        className="neobrutal-dial-clock"
      >
        <NeobrutalDigits text={text} />
      </p>
      <Progress fraction={fraction} />
      {status}
    </Card>
  );
}

// As quatro sessões de foco do ciclo, em estrelas do kit: cheias nas concluídas.
export function NeobrutalSessionSteps({ filled }: { filled: number }) {
  return (
    <span aria-hidden="true" data-testid="neobrutal-stars" className="neobrutal-stars">
      {[0, 1, 2, 3].map((index) => (
        <Star key={index} filled={index < filled} />
      ))}
    </span>
  );
}

export function NeobrutalCommandButton({
  icon,
  primary = false,
  disabled,
  onClick,
  children,
}: CommandButtonProps) {
  return (
    <Button
      variant={primary ? "default" : "neutral"}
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
export function NeobrutalOptions({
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
    <ToggleGroup
      label={label}
      options={options}
      value={value}
      disabled={disabled}
      onChange={onSelect}
    />
  );
}

// Lugar do mostrador enquanto a primeira resposta não chega.
export function NeobrutalLoader() {
  return (
    <Card data-testid="neobrutal-loader" className="neobrutal-loader">
      <Skeleton style={{ width: "50%" }} />
      <Skeleton style={{ width: "100%", height: 48 }} />
      <Skeleton style={{ width: "70%" }} />
    </Card>
  );
}
