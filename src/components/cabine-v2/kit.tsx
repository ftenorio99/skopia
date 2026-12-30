"use client";

import type { ComponentProps, ComponentType, ReactNode } from "react";

import type { CommandButtonProps } from "@/components/productivity/controls";
import type { ProductivityLayoutProps } from "@/components/productivity/productivity-layout";
import type { EventAlarmProps } from "@/components/today/use-event-alarm";
import type { AttentionCategory } from "@/lib/attention/types";
import type { AttentionSummary } from "@/lib/attention/view";
import type { ClockConfig } from "@/lib/preferences/clocks";
import type { Identity } from "@/lib/preferences/options";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import type { TimerKind } from "@/lib/productivity/types";
import type { SourceState } from "@/lib/runtime/runtime";
import type { WeatherDay, WeatherResponse } from "@/lib/weather/types";

import { useIdentity } from "./identity-context";
import { lazyPiece } from "./lazy-piece";
import type { HeaderStatusProps } from "./panel-source-state";

// Peças que toda identidade com componentes próprios traz (ADR 0009).
type CorePieces = {
  // No layout raiz: traz a folha da identidade às telas sem painel (Configurações e login).
  Page: ComponentType<{ sound: boolean }>;
  HeaderStatus: ComponentType<HeaderStatusProps>;
  CompletionAlarm: ComponentType<{
    kinds: readonly TimerKind[];
    sound: boolean;
    onOpenPanel?: () => void;
    onDismiss: () => void;
  }>;
  EventAlarm: ComponentType<EventAlarmProps>;
  TodayTime: ComponentType<{
    now: Date | null;
    time: string;
    date: string;
    clocks: readonly ClockConfig[];
    children: ReactNode;
  }>;
  WeatherTile: ComponentType<{
    location: WeatherLocation;
    data: WeatherResponse;
    state: SourceState;
  }>;
  // Cartão do Hoje. `cursor`, só nas Tarefas do dia: a peça pode marcar o fim do conteúdo com um cursor de terminal ou
  // usar a folha pautada.
  Card: ComponentType<{
    title: string;
    count?: string | null;
    loading?: boolean;
    cursor?: boolean;
    alarm?: ReactNode;
    children: ReactNode;
  }>;
  Tag: ComponentType<{ tone: "active" | "idle" | "overdue"; children: ReactNode }>;
  ProductivityLayout: ComponentType<ProductivityLayoutProps>;
  Dial: ComponentType<{ text: string; fraction: number; label: ReactNode; status?: ReactNode }>;
  CommandButton: ComponentType<CommandButtonProps>;
};

// Peças que só algumas têm; sem elas, o painel desenha o componente da Cabine.
type OptionalPieces = {
  // O grupo inteiro de opções ou só o botão de cada uma, dentro do grupo da Cabine.
  Options: ComponentType<{
    label: string;
    options: readonly { value: string; content: ReactNode }[];
    value: string | null;
    disabled: boolean;
    onSelect: (value: string) => void;
  }>;
  Option: ComponentType<ComponentProps<"button">>;
  // Marcas das quatro sessões de foco do ciclo do pomodoro, ao lado de "N sessões".
  SessionSteps: ComponentType<{ filled: number }>;
  Skeleton: ComponentType<{ className?: string }>;
  Loader: ComponentType<object>;
  Numeral: ComponentType<{ text: string }>;
  TaskCheck: ComponentType<{ phase: "idle" | "armed" | "pending" | "done" }>;
  AttentionSummary: ComponentType<{ summary: AttentionSummary | null }>;
  // Ícone de cada item da Central de Atenção.
  AttentionIcon: ComponentType<{ category: AttentionCategory }>;
  ForecastChart: ComponentType<{ days: readonly WeatherDay[] }>;
  WindyBackdrop: ComponentType<{ status: "loading" | "timeout" | null }>;
  TrackWave: ComponentType<{ fraction: number; ticking: boolean }>;
  // Título do painel no cabeçalho e moldura do item atual do trilho.
  Title: ComponentType<{ text: string }>;
  RailFrame: ComponentType<object>;
  // Relógio do modo noturno, para a fonte sem algarismos tabulares.
  NightDigits: ComponentType<{ text: string }>;
};

type Pieces = CorePieces & OptionalPieces;
type Kit = CorePieces &
  Partial<OptionalPieces> & {
    // Som da conclusão no lugar do sinal padrão.
    playAlert?: () => Promise<boolean>;
  };

const CORE = [
  "Page",
  "HeaderStatus",
  "CompletionAlarm",
  "EventAlarm",
  "TodayTime",
  "WeatherTile",
  "Card",
  "Tag",
  "ProductivityLayout",
  "Dial",
  "CommandButton",
] as const satisfies readonly (keyof CorePieces)[];

// `names` são as peças opcionais do kit: ficam escritas aqui porque o painel precisa saber, antes de
// o pedaço chegar, se desenha a peça ou o componente da Cabine.
function makeKit<Name extends keyof OptionalPieces>(
  load: () => Promise<CorePieces & Pick<OptionalPieces, Name>>,
  names: readonly Name[],
): Kit {
  const loadPieces = load as () => Promise<Pieces>;
  const entries = [...CORE, ...names].map((name) => [
    name,
    lazyPiece<object>(() =>
      loadPieces().then((pieces) => pieces[name] as unknown as ComponentType<object>),
    ),
  ]);
  return Object.fromEntries(entries) as Kit;
}

// Caderno (#164): os dois códigos usam as mesmas peças, e o papel vem dos tokens.
const SKETCH = makeKit(
  () => import("@/components/sketch/pieces"),
  [
    "Options",
    "Skeleton",
    "Loader",
    "SessionSteps",
    "RailFrame",
    "NightDigits",
    "TaskCheck",
    "AttentionIcon",
    "WindyBackdrop",
  ],
);

// Registro das identidades com componentes próprios: o único ponto de entrada do código de cada kit,
// baixado só com ela ativa. Uma identidade nova entra aqui, sem tocar nos painéis.
const KITS: Partial<Record<Identity, Kit>> = {
  eva: {
    ...makeKit(
      () => import("@/components/eva/pieces"),
      [
        "Options",
        "Numeral",
        "TaskCheck",
        "AttentionSummary",
        "ForecastChart",
        "WindyBackdrop",
        "TrackWave",
      ],
    ),
    playAlert: async () => (await import("@/components/eva/pieces")).playSfx("alert"),
  },
  scifi: makeKit(
    () => import("@/components/scifi/pieces"),
    [
      "Option",
      "Skeleton",
      "Loader",
      "TaskCheck",
      "AttentionSummary",
      "ForecastChart",
      "WindyBackdrop",
    ],
  ),
  cosmic: makeKit(
    () => import("@/components/cosmic/pieces"),
    [
      "Options",
      "Skeleton",
      "Loader",
      "Numeral",
      "TaskCheck",
      "AttentionSummary",
      "ForecastChart",
      "WindyBackdrop",
      "Title",
      "RailFrame",
      "NightDigits",
    ],
  ),
  glass: makeKit(
    () => import("@/components/glass/pieces"),
    [
      "Options",
      "Skeleton",
      "Loader",
      "SessionSteps",
      "TaskCheck",
      "AttentionIcon",
      "ForecastChart",
      "WindyBackdrop",
    ],
  ),
  neobrutal: makeKit(
    () => import("@/components/neobrutal/pieces"),
    [
      "Options",
      "Skeleton",
      "Loader",
      "SessionSteps",
      "NightDigits",
      "TaskCheck",
      "AttentionIcon",
      "ForecastChart",
      "WindyBackdrop",
    ],
  ),
  sketch: SKETCH,
  "sketch-board": SKETCH,
};

export function kitOf(identity: Identity): Kit | null {
  return KITS[identity] ?? null;
}

// Peças da identidade ativa, ou nulo nas que só trocam tokens.
export function useKit(): Kit | null {
  return kitOf(useIdentity().identity);
}

// Peça do layout raiz, que é componente de servidor e não lê o registro.
export function KitPage({ identity, sound }: { identity: Identity; sound: boolean }) {
  const kit = kitOf(identity);
  return kit && <kit.Page sound={sound} />;
}
