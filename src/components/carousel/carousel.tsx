"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode, TouchEvent } from "react";

import { PANEL_ICON_KEYS, type PanelIconKey } from "@/components/cabine-v2/icons";
import { NavRail } from "@/components/ui/nav-rail";
import { PanelHeader } from "@/components/ui/panel-header";
import type { RailBadgeInfo } from "@/lib/cabine-v2/rail-badges";

import { clampIndex, swipeDirection } from "./carousel-state";
import { PanelErrorBoundary } from "./panel-error-boundary";

export type Panel = {
  id: string;
  title: string;
  content: ReactNode;
  // Ícone do painel no trilho (SPEC-93); sem ele, vale o do id, se houver.
  icon?: PanelIconKey;
  // Estado da fonte no cabeçalho, passado pelas migrações de cada painel para a v3.
  status?: ReactNode;
};

type CarouselProps = {
  panels: Panel[];
  // Índice do painel em que o carrossel abre; fora do intervalo válido, é limitado a ele.
  initialIndex?: number;
  // Quando passado, o pai controla o índice atual (SPEC-38).
  activeIndex?: number;
  // Chamado a cada troca efetiva de painel (não nas pontas), para a #9 pausar as fontes.
  onIndexChange?: (index: number) => void;
  // Falso com a camada noturna por cima, para as setas não trocarem o painel escondido.
  keyboardEnabled?: boolean;
  // Com a camada noturna por cima, o carrossel inteiro sai do foco e da árvore de acessibilidade.
  inactive?: boolean;
  // Controles no fim do cabeçalho, como a engrenagem de /settings (SPEC-64).
  actions?: ReactNode;
  // Selos de estado do trilho por id de painel (SPEC-93).
  badges?: Partial<Record<string, RailBadgeInfo>>;
};

type Point = { x: number; y: number };

// Cabeçalho de 40 px abaixo do topo seguro (SPEC-93), à direita do trilho na larga: a lateral
// esquerda é a mesma da moldura dos painéis, que já soma o trilho.
const HEADER =
  "absolute inset-x-0 top-0 z-10 pt-[env(safe-area-inset-top)] pr-(--shell-inset-right) pl-(--shell-inset-left)";

// Lista vazia: sem trilho, o cabeçalho volta à lateral da área segura (SPEC-93, item 8).
const HEADER_WITHOUT_RAIL =
  "absolute inset-x-0 top-0 z-10 pt-[env(safe-area-inset-top)] pr-(--shell-inset-right) pl-[max(1rem,env(safe-area-inset-left))]";

function panelIcon(panel: Panel): PanelIconKey {
  if (panel.icon) return panel.icon;
  return (PANEL_ICON_KEYS as readonly string[]).includes(panel.id)
    ? (panel.id as PanelIconKey)
    : "today";
}

// Campos em que as setas do teclado movem o cursor e não trocam de painel.
function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  return (
    target.isContentEditable ||
    target.closest('[contenteditable]:not([contenteditable="false"])') !== null
  );
}

// Carrossel horizontal, um painel por tela (SPEC-7), dentro do shell da Cabine v3 (SPEC-93): trilho
// com o ícone e o estado de cada painel e cabeçalho de 40 px. O índice no estado é a fonte da
// verdade para o trilho de painéis, o título, o trilho lateral, o teclado e o swipe; o carrossel
// para nas pontas.
export function Carousel({
  panels,
  initialIndex = 0,
  activeIndex,
  onIndexChange,
  keyboardEnabled = true,
  inactive = false,
  actions,
  badges,
}: CarouselProps) {
  const count = panels.length;
  const [internalIndex, setInternalIndex] = useState(() => clampIndex(initialIndex, count));
  const index = activeIndex !== undefined ? clampIndex(activeIndex, count) : internalIndex;
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  const touchStart = useRef<Point | null>(null);
  const touchLast = useRef<Point | null>(null);

  const goTo = useCallback(
    (target: number) => {
      const next = clampIndex(target, count);
      if (next === indexRef.current) return;
      indexRef.current = next;
      if (activeIndex === undefined) setInternalIndex(next);
      onIndexChange?.(next);
    },
    [activeIndex, count, onIndexChange],
  );

  useEffect(() => {
    if (!keyboardEnabled) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTextEntry(event.target)) return;
      goTo(indexRef.current + (event.key === "ArrowRight" ? 1 : -1));
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goTo, keyboardEnabled]);

  function handleTouchStart(event: TouchEvent) {
    // Um segundo dedo cancela o gesto em andamento.
    if (event.touches.length !== 1) {
      touchStart.current = null;
      touchLast.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
    touchLast.current = touchStart.current;
  }

  function handleTouchMove(event: TouchEvent) {
    if (!touchStart.current) return;
    if (event.touches.length !== 1) {
      touchStart.current = null;
      touchLast.current = null;
      return;
    }
    const touch = event.touches[0];
    touchLast.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent) {
    const start = touchStart.current;
    // O fim vem do `changedTouches`; sem ele, vale a última posição do `touchmove`.
    const touch = event.changedTouches[0];
    const end = touch ? { x: touch.clientX, y: touch.clientY } : touchLast.current;
    touchStart.current = null;
    touchLast.current = null;
    if (!start || !end) return;

    const direction = swipeDirection(end.x - start.x, end.y - start.y);
    if (direction === "next") goTo(indexRef.current + 1);
    if (direction === "previous") goTo(indexRef.current - 1);
  }

  function handleTouchCancel() {
    touchStart.current = null;
    touchLast.current = null;
  }

  if (count === 0) {
    return (
      <section
        aria-roledescription="carrossel"
        aria-label="Painéis"
        aria-hidden={inactive || undefined}
        inert={inactive}
        className="relative flex h-dvh w-dvw items-center justify-center pt-(--shell-inset-top) pr-(--shell-inset-right) pb-(--shell-inset-bottom) pl-(--shell-inset-left)"
      >
        <div className={HEADER_WITHOUT_RAIL}>
          <PanelHeader actions={actions} />
        </div>
        <p className="text-sm text-v2-muted">Nenhum painel para mostrar.</p>
      </section>
    );
  }

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Painéis"
      aria-hidden={inactive || undefined}
      inert={inactive}
      className="relative h-dvh w-dvw overflow-hidden"
    >
      <div className={HEADER}>
        <PanelHeader title={panels[index].title} status={panels[index].status} actions={actions} />
      </div>
      <NavRail
        items={panels.map((panel) => ({
          id: panel.id,
          title: panel.title,
          icon: panelIcon(panel),
          badge: badges?.[panel.id],
        }))}
        currentIndex={index}
        onSelect={goTo}
      />

      <div
        className="flex h-full w-full touch-pan-y transition-transform duration-200 ease-out motion-reduce:transition-none motion-reduce:duration-0"
        style={{ transform: `translateX(-${index * 100}%)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
      >
        {panels.map((panel, position) => (
          <div
            key={panel.id}
            role="group"
            aria-roledescription="painel"
            aria-label={`${position + 1} de ${count}: ${panel.title}`}
            inert={position !== index}
            className="h-dvh w-dvw shrink-0"
          >
            <PanelErrorBoundary panelId={panel.id} panelTitle={panel.title}>
              {panel.content}
            </PanelErrorBoundary>
          </div>
        ))}
      </div>
    </section>
  );
}
