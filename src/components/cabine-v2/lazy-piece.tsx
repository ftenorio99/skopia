"use client";

import { lazy, Suspense, type ComponentType } from "react";

// Peça de uma identidade com componentes próprios (ADR 0009), num pedaço baixado só quando ela
// aparece. É `React.lazy`, e não `next/dynamic`, porque o segundo soma 1,2 KB ao pacote de todas as
// identidades e, com o Turbopack do Next 16.4, pré-carrega um pedaço que o build não gera (404).
// Sem ele, o HTML do servidor chega antes da folha da identidade: o globals.css esconde o carrossel
// até ela chegar (`eva-reveal`).
export function lazyPiece<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
): ComponentType<Props> {
  const Piece = lazy(() =>
    load().then((piece) => ({ default: piece })),
  ) as unknown as ComponentType<Props>;
  return function LazyPiece(props: Props) {
    return (
      <Suspense fallback={null}>
        <Piece {...props} />
      </Suspense>
    );
  };
}
