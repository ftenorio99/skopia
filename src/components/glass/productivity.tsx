"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/glass-ui/button";
import { Card } from "@/components/glass-ui/card";
import { CircularProgress } from "@/components/glass-ui/circular-progress";
import { SegmentedControl } from "@/components/glass-ui/segmented-control";
import { Skeleton } from "@/components/glass-ui/skeleton";
import { Stepper } from "@/components/glass-ui/stepper";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "@/components/glass-ui/tabs";
import { ControlGlyph } from "@/components/productivity/control-icons";
import type { CommandButtonProps } from "@/components/productivity/controls";
import type { ProductivityLayoutProps } from "@/components/productivity/productivity-layout";
import type { TimerKind } from "@/lib/productivity/types";

// Abas do kit no lugar dos botões da Cabine, com a mesma grade: mostrador à esquerda e comandos à
// direita em paisagem, tudo empilhado em retrato.
export function GlassProductivityLayout({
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
      activationMode="manual"
      // As setas andam entre as abas, e não trocam de painel (o carrossel as ouve na janela).
      onKeyDown={(event) => {
        const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
        if (horizontal && (event.target as Element).closest("[role=tab]")) event.stopPropagation();
      }}
      data-testid="productivity-layout"
      className="glass-prod"
    >
      <TabsList aria-label="Modos de produtividade" className="glass-prod-tabs">
        {tabs.map(({ id, label, suffix }) => (
          <TabsTrigger key={id} value={id}>
            <span>
              {label}
              {suffix}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="glass-prod-panel" tabIndex={-1}>
        {children}
      </TabsContent>
      {footer}
    </TabsRoot>
  );
}

// Mostrador: o contador dentro do Circular Progress do kit, com o que falta. O anel é decorativo, como o das
// outras identidades: o contador carrega a informação.
export function GlassDial({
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
    <Card intensity="strong" data-testid="productivity-dial" className="glass-dial">
      <div className="glass-dial-ring">
        <CircularProgress fraction={fraction} />
        <div className="glass-dial-body">
          {label}
          <p
            data-testid="productivity-clock"
            data-long={text.length > 5}
            className="glass-dial-clock"
          >
            {text}
          </p>
          {status}
        </div>
      </div>
    </Card>
  );
}

// As quatro sessões de foco do ciclo, no Stepper do kit.
export function GlassSessionSteps({ filled }: { filled: number }) {
  return <Stepper steps={4} completed={filled} />;
}

export function GlassCommandButton({
  icon,
  primary = false,
  disabled,
  onClick,
  children,
}: CommandButtonProps) {
  return (
    <Button
      variant={primary ? "default" : "secondary"}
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
export function GlassOptions({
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
      label={label}
      options={options}
      value={value}
      disabled={disabled}
      onChange={onSelect}
    />
  );
}

// Lugar do mostrador enquanto a primeira resposta não chega.
export function GlassLoader() {
  return (
    <Card data-testid="glass-loader" className="glass-loader">
      <Skeleton style={{ width: "50%" }} />
      <Skeleton style={{ width: "100%", height: 48 }} />
      <Skeleton style={{ width: "70%" }} />
    </Card>
  );
}
