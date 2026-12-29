import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { FIELD_SKINS } from "./field-skin";
import { EvaHexField } from "./hex-field";

let fills: number;
let frames: FrameRequestCallback[];
let intersect: (isIntersecting: boolean) => void;
let hidden: boolean;
let reduced: boolean;

beforeEach(() => {
  fills = 0;
  frames = [];
  hidden = false;
  reduced = false;
  const context = new Proxy(
    {},
    {
      get: (_, name) =>
        name === "fillRect"
          ? () => void (fills += 1)
          : name === "createLinearGradient" || name === "createRadialGradient"
            ? () => ({ addColorStop: () => {} })
            : () => {},
      set: () => true,
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => void (frames = []));
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = (isIntersecting) => callback([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const field = (paused = false) => <EvaHexField skin={FIELD_SKINS.dark} paused={paused} />;

// CA15 da SPEC-122.
it("desenha em laço quando está à vista", () => {
  render(field());
  expect(fills).toBeGreaterThan(0);
  expect(frames.length).toBeGreaterThan(0);
});

it("em pausa (modo noturno ou painel fora de vista), não desenha nem agenda quadro", () => {
  const { rerender } = render(field(true));
  expect(fills).toBe(0);
  expect(frames).toHaveLength(0);
  rerender(field(false));
  expect(frames.length).toBeGreaterThan(0);
  rerender(field(true));
  expect(frames).toHaveLength(0);
});

it("fora da tela, para; de volta, retoma", () => {
  render(field());
  intersect(false);
  expect(frames).toHaveLength(0);
  intersect(true);
  expect(frames.length).toBeGreaterThan(0);
});

it("com a página oculta, para", () => {
  render(field());
  hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  expect(frames).toHaveLength(0);
});

it("com movimento reduzido, desenha um quadro só", () => {
  reduced = true;
  render(field());
  expect(fills).toBeGreaterThan(0);
  expect(frames).toHaveLength(0);
});
