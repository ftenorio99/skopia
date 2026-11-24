import { describe, expect, it } from "vitest";

import { SWIPE_THRESHOLD_PX, clampIndex, swipeDirection } from "./carousel-state";

describe("clampIndex", () => {
  it("prende o índice entre o primeiro e o último painel", () => {
    expect(clampIndex(-1, 3)).toBe(0);
    expect(clampIndex(0, 3)).toBe(0);
    expect(clampIndex(2, 3)).toBe(2);
    expect(clampIndex(3, 3)).toBe(2);
  });

  it("devolve 0 com a lista vazia", () => {
    expect(clampIndex(0, 0)).toBe(0);
    expect(clampIndex(5, 0)).toBe(0);
  });
});

describe("swipeDirection", () => {
  it("usa o limiar de 50 px", () => {
    expect(SWIPE_THRESHOLD_PX).toBe(50);
  });

  it("avança com o dedo para a esquerda a partir de 50 px", () => {
    expect(swipeDirection(-50, 0)).toBe("next");
    expect(swipeDirection(-200, 10)).toBe("next");
    expect(swipeDirection(-49, 0)).toBeNull();
  });

  it("volta com o dedo para a direita a partir de 50 px", () => {
    expect(swipeDirection(50, 0)).toBe("previous");
    expect(swipeDirection(200, -10)).toBe("previous");
    expect(swipeDirection(49, 0)).toBeNull();
  });

  it("ignora o gesto mais vertical que horizontal", () => {
    expect(swipeDirection(60, 80)).toBeNull();
    expect(swipeDirection(-60, -80)).toBeNull();
    expect(swipeDirection(60, 60)).toBeNull();
  });
});
