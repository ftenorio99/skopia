import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Carousel, type Panel } from "./carousel";

const panels: Panel[] = [
  { id: "a", title: "Um", content: <p>conteúdo um</p> },
  { id: "b", title: "Dois", content: <p>conteúdo dois</p> },
  { id: "c", title: "Três", content: <p>conteúdo três</p> },
];

afterEach(cleanup);

function track() {
  return screen.getByRole("group", { name: "1 de 3: Um" }).parentElement as HTMLElement;
}

// Painel atual: o único sem `inert`.
function currentPanel() {
  const current = screen
    .getAllByRole("group", { hidden: true })
    .filter((p) => !p.hasAttribute("inert"));
  expect(current).toHaveLength(1);
  return current[0].getAttribute("aria-label");
}

function currentDot() {
  return screen
    .getAllByRole("button", { name: /^Ir para o painel/ })
    .filter((dot) => dot.getAttribute("aria-current") === "true")
    .map((dot) => dot.getAttribute("aria-label"));
}

function swipe(dx: number, dy = 0, startX = 300, startY = 200) {
  const el = track();
  fireEvent.touchStart(el, { touches: [{ clientX: startX, clientY: startY }] });
  fireEvent.touchEnd(el, {
    touches: [],
    changedTouches: [{ clientX: startX + dx, clientY: startY + dy }],
  });
}

describe("Carousel", () => {
  it("começa no primeiro painel, com o ponto dele marcado", () => {
    render(<Carousel panels={panels} />);

    expect(currentPanel()).toBe("1 de 3: Um");
    expect(currentDot()).toEqual(["Ir para o painel Um"]);
  });

  it("abre no painel do índice inicial, com o ponto dele marcado e as setas coerentes", () => {
    render(<Carousel panels={panels} initialIndex={2} />);

    expect(currentPanel()).toBe("3 de 3: Três");
    expect(currentDot()).toEqual(["Ir para o painel Três"]);
    expect(track().style.transform).toBe("translateX(-200%)");
    expect(
      (screen.getByRole("button", { name: "Próximo painel" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Painel anterior" }));
    expect(currentPanel()).toBe("2 de 3: Dois");
  });

  it("limita o índice inicial ao intervalo válido", () => {
    const { unmount } = render(<Carousel panels={panels} initialIndex={99} />);
    expect(currentPanel()).toBe("3 de 3: Três");
    unmount();

    render(<Carousel panels={panels} initialIndex={-4} />);
    expect(currentPanel()).toBe("1 de 3: Um");
  });

  it("não mostra painéis nem pontos de painéis que o chamador deixou de passar", () => {
    render(<Carousel panels={[panels[0], panels[2]]} />);

    expect(
      screen.getAllByRole("button", { name: /^Ir para o painel/ }).map((b) => b.ariaLabel),
    ).toEqual(["Ir para o painel Um", "Ir para o painel Três"]);
    expect(screen.queryByText("conteúdo dois")).toBeNull();
  });

  it("tem os atributos de acessibilidade do carrossel e dos painéis", () => {
    render(<Carousel panels={panels} />);

    const region = screen.getByRole("region", { name: "Painéis" });
    expect(region.getAttribute("aria-roledescription")).toBe("carrossel");
    const groups = screen.getAllByRole("group", { hidden: true });
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual([
      "1 de 3: Um",
      "2 de 3: Dois",
      "3 de 3: Três",
    ]);
    for (const group of groups) {
      expect(group.getAttribute("aria-roledescription")).toBe("painel");
    }
    expect(groups[0].hasAttribute("inert")).toBe(false);
    expect(groups[1].hasAttribute("inert")).toBe(true);
    expect(groups[2].hasAttribute("inert")).toBe(true);
    for (const control of screen.getAllByRole("button")) {
      expect(control.className).toContain("size-11");
      expect(control.className).toContain("focus-visible:outline-ring");
    }
  });

  it("troca o painel com transição de 300 ms, sem ela com movimento reduzido", () => {
    render(<Carousel panels={panels} />);

    expect(track().className).toContain("duration-300");
    expect(track().className).toContain("motion-reduce:transition-none");
    fireEvent.click(screen.getByRole("button", { name: "Próximo painel" }));
    expect(track().style.transform).toBe("translateX(-100%)");
  });

  describe("swipe", () => {
    it("avança com o dedo para a esquerda e volta para a direita", () => {
      render(<Carousel panels={panels} />);

      swipe(-200);
      expect(currentPanel()).toBe("2 de 3: Dois");
      swipe(200);
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("navega com 50 px e não com 49 px", () => {
      render(<Carousel panels={panels} />);

      swipe(-49);
      expect(currentPanel()).toBe("1 de 3: Um");
      swipe(-50);
      expect(currentPanel()).toBe("2 de 3: Dois");
    });

    it("não navega com o movimento mais vertical que horizontal", () => {
      render(<Carousel panels={panels} />);

      swipe(-60, 80);
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("usa a última posição do touchmove quando o touchend não traz o toque", () => {
      render(<Carousel panels={panels} />);

      const el = track();
      fireEvent.touchStart(el, { touches: [{ clientX: 300, clientY: 200 }] });
      fireEvent.touchMove(el, { touches: [{ clientX: 100, clientY: 200 }] });
      fireEvent.touchEnd(el, { touches: [], changedTouches: [] });
      expect(currentPanel()).toBe("2 de 3: Dois");
    });

    it("não navega com dois dedos", () => {
      render(<Carousel panels={panels} />);

      const el = track();
      fireEvent.touchStart(el, { touches: [{ clientX: 300, clientY: 200 }] });
      fireEvent.touchStart(el, {
        touches: [
          { clientX: 300, clientY: 200 },
          { clientX: 400, clientY: 200 },
        ],
      });
      fireEvent.touchEnd(el, { touches: [], changedTouches: [{ clientX: 100, clientY: 200 }] });
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("não navega depois de um touchcancel", () => {
      render(<Carousel panels={panels} />);

      const el = track();
      fireEvent.touchStart(el, { touches: [{ clientX: 300, clientY: 200 }] });
      fireEvent.touchCancel(el, { touches: [] });
      fireEvent.touchEnd(el, { touches: [], changedTouches: [{ clientX: 100, clientY: 200 }] });
      expect(currentPanel()).toBe("1 de 3: Um");
    });
  });

  describe("teclado", () => {
    it("avança com → e volta com ←", () => {
      render(<Carousel panels={panels} />);

      fireEvent.keyDown(window, { key: "ArrowRight" });
      expect(currentPanel()).toBe("2 de 3: Dois");
      fireEvent.keyDown(window, { key: "ArrowLeft" });
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("avança um painel por evento de tecla repetida, parando na ponta", () => {
      render(<Carousel panels={panels} />);

      for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: "ArrowRight", repeat: i > 0 });
      expect(currentPanel()).toBe("3 de 3: Três");
    });

    it.each(["altKey", "ctrlKey", "metaKey"])("ignora as setas com %s", (modifier) => {
      render(<Carousel panels={panels} />);

      fireEvent.keyDown(window, { key: "ArrowRight", [modifier]: true });
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("ignora as setas dentro de campos de texto", () => {
      render(
        <>
          <input aria-label="campo" />
          <div contentEditable suppressContentEditableWarning>
            <span data-testid="editable">texto</span>
          </div>
          <Carousel panels={panels} />
        </>,
      );

      fireEvent.keyDown(screen.getByLabelText("campo"), { key: "ArrowRight" });
      fireEvent.keyDown(screen.getByTestId("editable"), { key: "ArrowRight" });
      expect(currentPanel()).toBe("1 de 3: Um");
    });
  });

  describe("setas e pontos", () => {
    it("as setas da tela avançam e voltam", () => {
      render(<Carousel panels={panels} />);

      fireEvent.click(screen.getByRole("button", { name: "Próximo painel" }));
      expect(currentPanel()).toBe("2 de 3: Dois");
      fireEvent.click(screen.getByRole("button", { name: "Painel anterior" }));
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("tocar num ponto vai para o painel dele e marca o ponto com o destaque", () => {
      render(<Carousel panels={panels} />);

      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(currentPanel()).toBe("3 de 3: Três");
      expect(currentDot()).toEqual(["Ir para o painel Três"]);
      const dot = screen.getByRole("button", { name: "Ir para o painel Três" });
      expect(dot.className).toContain("rounded-full");
      expect(dot.querySelector("span")?.className).toContain("bg-accent");
      const other = screen.getByRole("button", { name: "Ir para o painel Um" });
      expect(other.querySelector("span")?.className).not.toContain("bg-accent");
    });
  });

  describe("pontas", () => {
    it("no primeiro painel, não volta", () => {
      render(<Carousel panels={panels} />);

      expect(
        (screen.getByRole("button", { name: "Painel anterior" }) as HTMLButtonElement).disabled,
      ).toBe(true);
      fireEvent.keyDown(window, { key: "ArrowLeft" });
      swipe(200);
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("no último painel, não avança nem dá a volta", () => {
      render(<Carousel panels={panels} />);

      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(
        (screen.getByRole("button", { name: "Próximo painel" }) as HTMLButtonElement).disabled,
      ).toBe(true);
      fireEvent.keyDown(window, { key: "ArrowRight" });
      swipe(-200);
      expect(currentPanel()).toBe("3 de 3: Três");
    });
  });

  it("com keyboardEnabled false, as setas não trocam o painel (CA21)", () => {
    render(<Carousel panels={panels} keyboardEnabled={false} />);

    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(currentPanel()).toBe("1 de 3: Um");
  });

  it("chama onIndexChange só nas trocas efetivas", () => {
    const onIndexChange = vi.fn();
    render(<Carousel panels={panels} onIndexChange={onIndexChange} />);

    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Um" }));
    expect(onIndexChange).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onIndexChange.mock.calls).toEqual([[1], [2]]);
  });

  it("com um painel só, desabilita as duas setas e mostra um ponto", () => {
    render(<Carousel panels={panels.slice(0, 1)} />);

    expect(
      (screen.getByRole("button", { name: "Painel anterior" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Próximo painel" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getAllByRole("button", { name: /^Ir para o painel/ })).toHaveLength(1);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("group", { name: "1 de 1: Um" }).hasAttribute("inert")).toBe(false);
  });

  it("com a lista vazia, mostra a mensagem sem setas nem pontos e respeita safe-area-inset-* (CA6)", () => {
    render(<Carousel panels={[]} />);

    expect(screen.getByText("Nenhum painel para mostrar.")).toBeDefined();
    expect(screen.queryAllByRole("button")).toHaveLength(0);

    const region = screen.getByRole("region", { name: "Painéis" });
    const classes = region.className.split(/\s+/);
    expect(classes).toContain("pt-[max(1rem,env(safe-area-inset-top))]");
    expect(classes).toContain("pr-[max(1rem,env(safe-area-inset-right))]");
    expect(classes).toContain("pb-[max(1rem,env(safe-area-inset-bottom))]");
    expect(classes).toContain("pl-[max(1rem,env(safe-area-inset-left))]");
  });
});
