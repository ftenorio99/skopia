"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode, TouchEvent } from "react";

import { ChevronIcon } from "@/components/cabine-v2/icons";

import { clampIndex, swipeDirection } from "./carousel-state";
import { PanelErrorBoundary } from "./panel-error-boundary";

export type Panel = {
  id: string;
  title: string;
  content: ReactNode;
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
  // Controles no fim da barra superior do shell, como a engrenagem de /settings (SPEC-64).
  actions?: ReactNode;
};

type Point = { x: number; y: number };

// Shell Cabine v2 (SPEC-64, docs/design.md "Shell do carrossel"). Alvo de toque de 44 px e anel
// de foco de 3 px, comuns aos controles do shell.
const CONTROL =
  "flex size-11 shrink-0 items-center justify-center focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";

// Setas: só com mouse (hover e ponteiro fino) e viewport larga; fora disso, `display: none`.
const ARROW = `${CONTROL} hidden rounded-v2-control text-v2-muted hover:text-v2-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-v2-muted mouse:min-[600px]:flex`;

// Barra superior de 44 px abaixo do topo seguro, com as laterais da moldura dos painéis.
const TOP_BAR =
  "absolute inset-x-0 top-0 z-10 pt-[env(safe-area-inset-top)] pr-(--shell-inset-right) pl-(--shell-inset-left)";

// Navegação: no centro da barra superior na viewport larga; na estreita, numa barra inferior
// de 44 px acima da base segura. Uma só no DOM, trocada de lugar só por CSS.
const NAV =
  "fixed inset-x-0 bottom-[env(safe-area-inset-bottom)] flex h-11 items-center justify-center min-[600px]:static min-[600px]:shrink-0";

function Brand({ title }: { title?: string }) {
  return (
    <p data-testid="shell-brand" className="min-w-0 flex-1 basis-0 truncate text-sm">
      <span className="font-semibold text-v2-foreground">skopia</span>
      {title !== undefined && <span className="text-v2-muted"> · {title}</span>}
    </p>
  );
}

function Actions({ children }: { children?: ReactNode }) {
  return <div className="flex flex-1 basis-0 justify-end">{children}</div>;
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

// Carrossel horizontal, um painel por tela (SPEC-7), dentro do shell Cabine v2 (SPEC-64). O índice
// no estado é a fonte da verdade para o trilho, o título da barra, as setas, os indicadores, o
// teclado e o swipe; o carrossel para nas pontas.
export function Carousel({
  panels,
  initialIndex = 0,
  activeIndex,
  onIndexChange,
  keyboardEnabled = true,
  inactive = false,
  actions,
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
        <div className={TOP_BAR}>
          <div className="flex h-11 items-center gap-2">
            <Brand />
            <Actions>{actions}</Actions>
          </div>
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
      <div className={TOP_BAR}>
        <div className="flex h-11 items-center gap-2">
          <Brand title={panels[index].title} />
          <nav aria-label="Navegação entre painéis" className={NAV}>
            <button
              type="button"
              aria-label="Painel anterior"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
              className={ARROW}
            >
              <ChevronIcon direction="left" />
            </button>
            {panels.map((panel, position) => {
              const current = position === index;
              return (
                <button
                  key={panel.id}
                  type="button"
                  aria-label={`Ir para o painel ${panel.title}`}
                  aria-current={current ? "true" : undefined}
                  onClick={() => goTo(position)}
                  className={`${CONTROL} group rounded-full`}
                >
                  <span
                    aria-hidden="true"
                    data-testid="shell-indicator"
                    className={`h-1.5 rounded-full transition-[width] duration-200 ease-out motion-reduce:transition-none motion-reduce:duration-0 ${current ? "w-4 bg-v2-accent" : "w-1.5 bg-v2-muted group-hover:bg-v2-foreground"}`}
                  />
                </button>
              );
            })}
            <button
              type="button"
              aria-label="Próximo painel"
              disabled={index === count - 1}
              onClick={() => goTo(index + 1)}
              className={ARROW}
            >
              <ChevronIcon direction="right" />
            </button>
          </nav>
          <Actions>{actions}</Actions>
        </div>
      </div>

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
