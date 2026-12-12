import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Carousel, type Panel } from "./carousel";

const panels: Panel[] = [
  { id: "a", title: "Um", content: <p>conteúdo um</p> },
  { id: "b", title: "Dois", content: <p>conteúdo dois</p> },
  { id: "c", title: "Três", content: <p>conteúdo três</p> },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function track() {
  return screen.getAllByRole("group", { hidden: true })[0].parentElement as HTMLElement;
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

  it("abre no painel do índice inicial, com o item dele marcado no trilho", () => {
    render(<Carousel panels={panels} initialIndex={2} />);

    expect(currentPanel()).toBe("3 de 3: Três");
    expect(currentDot()).toEqual(["Ir para o painel Três"]);
    expect(track().style.transform).toBe("translateX(-200%)");
    fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Dois" }));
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
      expect(control.className).toContain("focus-visible:outline-v2-focus");
    }
  });

  it("troca o painel com transição de 200 ms, sem ela com movimento reduzido (CA11 da SPEC-64)", () => {
    render(<Carousel panels={panels} />);

    expect(track().className).toContain("duration-200");
    expect(track().className).toContain("ease-out");
    expect(track().className).toContain("motion-reduce:transition-none");
    fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Dois" }));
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

  describe("trilho (SPEC-93)", () => {
    it("não tem mais as setas de mouse nem os pontos", () => {
      render(<Carousel panels={panels} />);

      expect(screen.queryByRole("button", { name: "Próximo painel" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Painel anterior" })).toBeNull();
      expect(screen.queryAllByTestId("shell-indicator")).toHaveLength(0);
    });

    it("tocar num item vai para o painel dele e marca o item com fundo, cor e barra", () => {
      render(<Carousel panels={panels} />);

      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(currentPanel()).toBe("3 de 3: Três");
      expect(currentDot()).toEqual(["Ir para o painel Três"]);
      const item = screen.getByRole("button", { name: "Ir para o painel Três" });
      expect(item.className).toContain("bg-v2-surface-raised");
      expect(item.className).toContain("text-v2-accent");
      expect(within(item).getByTestId("rail-current-bar")).toBeDefined();
      const other = screen.getByRole("button", { name: "Ir para o painel Um" });
      expect(other.className).not.toContain("bg-v2-surface-raised");
    });

    it("usa o ícone do painel ou o do id e repete o selo no nome acessível", () => {
      render(
        <Carousel
          panels={[
            { id: "tasks", title: "Tarefas", content: <p>t</p> },
            { id: "x", title: "Outro", icon: "spotify", content: <p>x</p> },
          ]}
          badges={{ tasks: { badge: { kind: "overdue" }, label: "2 atrasadas" } }}
        />,
      );

      expect(
        screen.getByRole("button", { name: "Ir para o painel Tarefas, 2 atrasadas" }),
      ).toBeDefined();
      expect(screen.getByRole("button", { name: "Ir para o painel Outro" })).toBeDefined();
      expect(screen.getAllByTestId("rail-badge")).toHaveLength(1);
    });
  });

  describe("pontas", () => {
    it("no primeiro painel, não volta", () => {
      render(<Carousel panels={panels} />);

      fireEvent.keyDown(window, { key: "ArrowLeft" });
      swipe(200);
      expect(currentPanel()).toBe("1 de 3: Um");
    });

    it("no último painel, não avança nem dá a volta", () => {
      render(<Carousel panels={panels} />);

      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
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

  it("com um painel só, mostra um item no trilho", () => {
    render(<Carousel panels={panels.slice(0, 1)} />);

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
    for (const side of ["top", "right", "bottom", "left"]) {
      expect(classes).toContain(`p${side[0]}-(--shell-inset-${side})`);
    }
  });

  describe("shell Cabine v3 (SPEC-64, SPEC-93)", () => {
    function brand() {
      return screen.getByTestId("shell-brand");
    }

    it("o título do cabeçalho acompanha o painel atual pelo trilho, swipe, teclado e índice inicial", () => {
      const { unmount } = render(<Carousel panels={panels} />);
      expect(brand().textContent).toBe("skopia/Um");

      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(brand().textContent).toBe("skopia/Três");
      swipe(200);
      expect(brand().textContent).toBe("skopia/Dois");
      swipe(200);
      expect(brand().textContent).toBe("skopia/Um");
      fireEvent.keyDown(window, { key: "ArrowRight" });
      expect(brand().textContent).toBe("skopia/Dois");
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(brand().textContent).toBe("skopia/Três");
      unmount();

      // O `?panel=` chega ao carrossel como índice inicial.
      render(<Carousel panels={panels} initialIndex={2} />);
      expect(brand().textContent).toBe("skopia/Três");
    });

    it("o título é texto comum, truncado, sem heading nem região viva (CA2)", () => {
      render(<Carousel panels={panels} />);

      expect(brand().tagName).toBe("P");
      expect(brand().closest("[aria-live]")).toBeNull();
      expect(screen.queryAllByRole("heading")).toHaveLength(0);
      expect(brand().className.split(/\s+/)).toContain("min-w-0");
      expect(within(brand()).getByText("Um").className.split(/\s+/)).toContain("truncate");
      expect(screen.getByTestId("panel-header").className.split(/\s+/)).toContain("h-10");
    });

    it("o trilho tem um item por painel, com nome e aria-current no atual", () => {
      render(<Carousel panels={panels} initialIndex={1} />);

      const nav = screen.getByRole("navigation", { name: "Navegação entre painéis" });
      expect(
        within(nav)
          .getAllByRole("button")
          .map((b) => b.getAttribute("aria-label")),
      ).toEqual(["Ir para o painel Um", "Ir para o painel Dois", "Ir para o painel Três"]);
      expect(currentDot()).toEqual(["Ir para o painel Dois"]);
    });

    it("o slot actions fica no fim do cabeçalho, fora do trilho", () => {
      render(<Carousel panels={panels} actions={<a href="/settings">Engrenagem</a>} />);

      const nav = screen.getByRole("navigation", { name: "Navegação entre painéis" });
      const action = screen.getByRole("link", { name: "Engrenagem" });
      expect(within(screen.getByTestId("panel-header")).getByRole("link")).toBe(action);
      expect(nav.contains(action)).toBe(false);
      expect(
        brand().compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("com a lista vazia, a barra mostra a marca e as ações, sem navegação", () => {
      render(<Carousel panels={[]} actions={<a href="/settings">Engrenagem</a>} />);

      expect(brand().textContent).toBe("skopia");
      expect(screen.getByRole("link", { name: "Engrenagem" })).toBeDefined();
      expect(screen.queryByRole("navigation")).toBeNull();
    });
  });

  describe("isolamento de falhas por painel (SPEC-50)", () => {
    function StatefulPanel({ label }: { label: string }) {
      const [count, setCount] = useState(0);
      return (
        <div>
          <p>{label}</p>
          <button type="button" onClick={() => setCount((value) => value + 1)}>
            {label}: {count}
          </button>
        </div>
      );
    }

    function BrokenPanel({
      shouldThrow,
      recoveredLabel,
    }: {
      shouldThrow: () => boolean;
      recoveredLabel: string;
    }) {
      if (shouldThrow()) {
        throw new Error(`Erro interno em ${recoveredLabel}`);
      }
      return <p>{recoveredLabel}</p>;
    }

    it("isola falha de um painel, preserva o estado dos irmãos e recupera só o painel afetado (CA1, CA4)", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      let failSecond = true;

      render(
        <Carousel
          panels={[
            { id: "a", title: "Um", content: <StatefulPanel label="Estado Um" /> },
            {
              id: "b",
              title: "Dois",
              content: (
                <BrokenPanel
                  shouldThrow={() => failSecond}
                  recoveredLabel="Conteúdo Dois recuperado"
                />
              ),
            },
            { id: "c", title: "Três", content: <StatefulPanel label="Estado Três" /> },
          ]}
        />,
      );

      // Interage com o painel saudável 1 para criar estado interno.
      fireEvent.click(screen.getByRole("button", { name: "Estado Um: 0" }));
      expect(screen.getByRole("button", { name: "Estado Um: 1" })).toBeDefined();

      // Navega para o painel 2 em falha: exibe fallback isolado.
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Dois" }));
      expect(currentPanel()).toBe("2 de 3: Dois");
      const secondGroup = screen.getByRole("group", { name: "2 de 3: Dois" });
      expect(within(secondGroup).getByRole("alert").textContent).toContain(
        "Erro ao exibir este painel.",
      );

      // Navega para o painel 3 saudável e altera estado interno dele.
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(currentPanel()).toBe("3 de 3: Três");
      fireEvent.click(screen.getByRole("button", { name: "Estado Três: 0" }));
      expect(screen.getByRole("button", { name: "Estado Três: 1" })).toBeDefined();

      // Volta ao painel 2 e aciona recuperação isolada.
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Dois" }));
      failSecond = false;
      fireEvent.click(within(secondGroup).getByRole("button", { name: "Tentar novamente" }));
      expect(within(secondGroup).getByText("Conteúdo Dois recuperado")).toBeDefined();

      // Confirma que os painéis 1 e 3 mantiveram o estado sem desmontar.
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Um" }));
      expect(screen.getByRole("button", { name: "Estado Um: 1" })).toBeDefined();
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(screen.getByRole("button", { name: "Estado Três: 1" })).toBeDefined();
    });

    it("mantém swipe, teclado, trilho e regras de ponta funcionais com painel em fallback (CA6)", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});

      const { unmount } = render(
        <Carousel
          panels={[
            {
              id: "first",
              title: "Primeiro",
              content: <BrokenPanel shouldThrow={() => true} recoveredLabel="ok" />,
            },
            { id: "middle", title: "Meio", content: <p>Meio saudável</p> },
            {
              id: "last",
              title: "Último",
              content: <BrokenPanel shouldThrow={() => true} recoveredLabel="ok" />,
            },
          ]}
        />,
      );

      // Falha no primeiro painel: navegação por swipe, teclado e trilho ativa.
      swipe(-200);
      expect(currentPanel()).toBe("2 de 3: Meio");
      fireEvent.keyDown(window, { key: "ArrowRight" });
      expect(currentPanel()).toBe("3 de 3: Último");
      fireEvent.keyDown(window, { key: "ArrowRight" });
      expect(currentPanel()).toBe("3 de 3: Último");
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Meio" }));
      expect(currentPanel()).toBe("2 de 3: Meio");
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Primeiro" }));
      expect(currentPanel()).toBe("1 de 3: Primeiro");
      unmount();

      // Falha no único painel: um item no trilho e fallback visível.
      render(
        <Carousel
          panels={[
            {
              id: "solo",
              title: "Único",
              content: <BrokenPanel shouldThrow={() => true} recoveredLabel="ok" />,
            },
          ]}
        />,
      );
      expect(screen.getAllByRole("button", { name: /^Ir para o painel/ })).toHaveLength(1);
      expect(screen.getByRole("alert").textContent).toContain("Único");
    });

    it("mantém painel fora da tela em falha sob inert e isola falhas simultâneas em dois painéis (CA7)", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      let failTwo = true;
      const failThree = true;

      render(
        <Carousel
          panels={[
            { id: "a", title: "Um", content: <p>Painel Um saudável</p> },
            {
              id: "b",
              title: "Dois",
              content: <BrokenPanel shouldThrow={() => failTwo} recoveredLabel="Dois recuperado" />,
            },
            {
              id: "c",
              title: "Três",
              content: (
                <BrokenPanel shouldThrow={() => failThree} recoveredLabel="Três recuperado" />
              ),
            },
          ]}
        />,
      );

      const groups = screen.getAllByRole("group", { hidden: true });
      expect(groups[0].hasAttribute("inert")).toBe(false);
      expect(groups[1].hasAttribute("inert")).toBe(true);
      expect(groups[2].hasAttribute("inert")).toBe(true);

      // Painel atual segue saudável e os fallbacks fora da tela estão sob `inert`.
      expect(within(groups[0]).getByText("Painel Um saudável")).toBeDefined();
      expect(within(groups[1]).getByText("Erro ao exibir este painel.")).toBeDefined();
      expect(within(groups[1]).getByText("Dois")).toBeDefined();
      expect(within(groups[2]).getByText("Erro ao exibir este painel.")).toBeDefined();
      expect(within(groups[2]).getByText("Três")).toBeDefined();

      // Navega até o painel 2: `inert` sai e recuperar o painel 2 não altera o painel 3.
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Dois" }));
      expect(groups[1].hasAttribute("inert")).toBe(false);
      expect(groups[2].hasAttribute("inert")).toBe(true);

      failTwo = false;
      fireEvent.click(within(groups[1]).getByRole("button", { name: "Tentar novamente" }));
      expect(within(groups[1]).getByText("Dois recuperado")).toBeDefined();

      // Painel 3 continua em fallback com seu próprio título.
      fireEvent.click(screen.getByRole("button", { name: "Ir para o painel Três" }));
      expect(groups[2].hasAttribute("inert")).toBe(false);
      expect(within(groups[2]).getByRole("alert").textContent).toContain("Três");
    });
  });
});
