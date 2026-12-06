import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PanelErrorBoundary } from "./panel-error-boundary";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Thrower({
  shouldThrow,
  message = "Falha interna detalhada",
  onMount,
}: {
  shouldThrow: boolean;
  message?: string;
  onMount?: () => void;
}) {
  const [clicks, setClicks] = useState(0);

  useEffect(() => {
    onMount?.();
  }, [onMount]);

  if (shouldThrow) {
    throw new Error(message);
  }

  return (
    <button type="button" onClick={() => setClicks((value) => value + 1)}>
      Painel normal ({clicks})
    </button>
  );
}

describe("PanelErrorBoundary", () => {
  it("renderiza os filhos sem nó extra no caminho saudável (CA1)", () => {
    const { container } = render(
      <PanelErrorBoundary panelId="weather" panelTitle="Clima">
        <p data-testid="child">Conteúdo saudável</p>
      </PanelErrorBoundary>,
    );

    expect(container.childElementCount).toBe(1);
    expect(container.firstElementChild).toBe(screen.getByTestId("child"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("captura erro de renderização, oculta detalhes técnicos/maliciosos e exibe fallback Cabine acessível (CA2, CA8, CA9)", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const maliciousMessage = "<img src=x onerror=alert(1)> segredo-stack-123";

    const { container } = render(
      <PanelErrorBoundary panelId="weather" panelTitle="Clima">
        <Thrower shouldThrow message={maliciousMessage} />
      </PanelErrorBoundary>,
    );

    const section = screen.getByRole("region", { name: "Clima" });
    const sectionClasses = section.className.split(/\s+/);
    expect(sectionClasses).toContain("h-full");
    expect(sectionClasses).toContain("overflow-hidden");
    expect(sectionClasses).toContain("pt-[max(0.5rem,env(safe-area-inset-top))]");
    expect(sectionClasses).toContain("pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)]");
    expect(sectionClasses).toContain("pb-[calc(env(safe-area-inset-bottom)+2.75rem)]");
    expect(sectionClasses).toContain("pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)]");
    expect(sectionClasses).toContain("portrait:pt-[calc(env(safe-area-inset-top)+4rem)]");

    const alert = screen.getByRole("alert");
    expect(alert.className).toContain("rounded-card");
    expect(alert.className).toContain("border-border");
    expect(alert.className).toContain("bg-card");
    expect(alert.textContent).toContain("Clima");
    expect(alert.textContent).toContain("Erro ao exibir este painel.");
    expect(alert.textContent).toContain("Os outros painéis continuam funcionando normalmente.");
    expect(alert.textContent).not.toContain("segredo-stack-123");
    expect(alert.textContent).not.toContain("onerror");
    expect(alert.textContent).not.toContain("Thrower");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();

    const retryButton = screen.getByRole("button", { name: "Tentar novamente" });
    expect(retryButton.className).toContain("min-h-11");
    expect(retryButton.className).toContain("rounded-base");
    expect(retryButton.className).toContain("bg-primary");
    expect(retryButton.className).toContain("text-primary-foreground");
    expect(retryButton.className).toContain("focus-visible:outline-ring");
    expect(retryButton.className).toContain("motion-reduce:transition-none");

    expect(consoleSpy).toHaveBeenCalled();
  });

  it("registra o erro via console.error com panelId, error e componentStack em componentDidCatch (CA3)", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <PanelErrorBoundary panelId="agenda" panelTitle="Agenda">
        <Thrower shouldThrow message="Falha da agenda" />
      </PanelErrorBoundary>,
    );

    const boundaryCall = consoleSpy.mock.calls.find(
      (call) => typeof call[0] === "string" && call[0].includes('painel "agenda"'),
    );
    expect(boundaryCall).toBeDefined();
    expect(boundaryCall?.[1]).toBeInstanceOf(Error);
    expect((boundaryCall?.[1] as Error).message).toBe("Falha da agenda");
    expect(typeof boundaryCall?.[2]).toBe("string");
    expect(boundaryCall?.[2]).toContain("Thrower");
  });

  it("reseta o erro e remonta a subárvore ao clicar em Tentar novamente (CA4)", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onMount = vi.fn();
    let shouldThrow = true;

    function ControlledPanel() {
      return <Thrower shouldThrow={shouldThrow} onMount={onMount} />;
    }

    render(
      <PanelErrorBoundary panelId="tasks" panelTitle="Tarefas">
        <ControlledPanel />
      </PanelErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toBeDefined();
    expect(onMount).not.toHaveBeenCalled();

    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Painel normal (0)" })).toBeDefined();
    expect(onMount).toHaveBeenCalledTimes(1);
  });

  it("mantém o fallback estável e volta a registrar no console em falhas persistentes e cliques repetidos (CA5)", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <PanelErrorBoundary panelId="weather" panelTitle="Clima">
        <Thrower shouldThrow message="Falha persistente" />
      </PanelErrorBoundary>,
    );

    const countBoundaryLogs = () =>
      consoleSpy.mock.calls.filter(
        (call) => typeof call[0] === "string" && call[0].includes('painel "weather"'),
      ).length;

    expect(countBoundaryLogs()).toBe(1);
    expect(screen.getByRole("alert")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(countBoundaryLogs()).toBe(2);
    expect(screen.getByRole("alert")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(countBoundaryLogs()).toBe(3);
    expect(screen.getByRole("alert")).toBeDefined();
  });
});
