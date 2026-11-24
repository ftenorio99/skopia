// Regras puras do carrossel (SPEC-7), separadas do componente para os testes unitários.

// Deslocamento horizontal mínimo, em px, para um gesto contar como swipe (50 px conta).
export const SWIPE_THRESHOLD_PX = 50;

export type SwipeDirection = "next" | "previous";

// Prende o índice entre 0 e `count - 1`. Com a lista vazia, devolve 0. O carrossel para nas
// pontas: não há volta do último para o primeiro.
export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(index, 0), count - 1);
}

// Direção do gesto a partir do deslocamento entre o início e o fim do toque. Só conta com o
// horizontal de pelo menos SWIPE_THRESHOLD_PX e maior, em valor absoluto, que o vertical.
// Dedo para a esquerda (dx negativo) avança; para a direita, volta.
export function swipeDirection(dx: number, dy: number): SwipeDirection | null {
  if (Math.abs(dx) <= Math.abs(dy)) return null;
  if (dx <= -SWIPE_THRESHOLD_PX) return "next";
  if (dx >= SWIPE_THRESHOLD_PX) return "previous";
  return null;
}
