import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PanelScope } from "@/components/runtime/panel-scope";
import type { WeatherLocation } from "@/lib/preferences/weather-location";

import { WINDY_IFRAME_SANDBOX, WINDY_LOAD_TIMEOUT_MS, WindyMapPanel } from "./windy-map-panel";

const BRASILIA: WeatherLocation = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

const RECIFE: WeatherLocation = {
  name: "Recife",
  latitude: -8.05,
  longitude: -34.88,
  timeZone: "America/Sao_Paulo",
};

function setDocumentVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

describe("WindyMapPanel", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setDocumentVisibility("visible");
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    setDocumentVisibility("visible");
  });

  it("exibe estado vazio com link para /settings quando weatherLocation é null", () => {
    render(
      <PanelScope panelId="windy" current={true}>
        <WindyMapPanel location={null} />
      </PanelScope>,
    );

    expect(screen.getByText("Local do clima não configurado.")).toBeDefined();
    const link = screen.getByRole("link", { name: "Configurar" });
    expect(link.getAttribute("href")).toBe("/settings");
    expect(link.className).toContain("h-11");
    expect(link.className).toContain("focus-visible:outline-[3px]");
    expect(screen.queryByTitle("Mapa meteorológico Windy")).toBeNull();
  });

  it("monta o iframe apenas quando ativo, fora do modo noturno e com aba visível", () => {
    const { rerender } = render(
      <PanelScope panelId="windy" current={false} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );
    expect(screen.queryByTitle("Mapa meteorológico Windy")).toBeNull();

    rerender(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );
    const iframe = screen.getByTitle("Mapa meteorológico Windy");
    expect(iframe.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(iframe.getAttribute("sandbox")).toBe(WINDY_IFRAME_SANDBOX);
    expect(iframe.getAttribute("src")).toContain("overlay=wind");
    expect(iframe.getAttribute("src")).toContain("lat=-15.79");
    expect(iframe.getAttribute("src")).toContain("lon=-47.88");

    // Modo noturno desmonta o iframe
    rerender(
      <PanelScope panelId="windy" current={true} nightModeActive={true}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );
    expect(screen.queryByTitle("Mapa meteorológico Windy")).toBeNull();

    // Volta do modo noturno e oculta a aba (simulação determinística de visibilityState)
    rerender(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );
    expect(screen.getByTitle("Mapa meteorológico Windy")).toBeDefined();

    setDocumentVisibility("hidden");
    expect(screen.queryByTitle("Mapa meteorológico Windy")).toBeNull();

    setDocumentVisibility("visible");
    expect(screen.getByTitle("Mapa meteorológico Windy")).toBeDefined();
  });

  it("mantém ações acessíveis e não exibe confirmação falsa após onLoad", () => {
    render(
      <PanelScope panelId="windy" current={true}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    const retryButton = screen.getByRole("button", { name: "Tentar novamente" });
    const externalLink = screen.getByRole("link", { name: "Abrir no Windy" });
    expect(retryButton.className).toContain("min-h-11");
    expect(retryButton.className).toContain("focus-visible:outline-[3px]");
    expect(externalLink.getAttribute("href")).toBe("https://www.windy.com/-15.79/-47.88");
    expect(externalLink.getAttribute("target")).toBe("_blank");
    expect(externalLink.getAttribute("rel")).toBe("noopener noreferrer");
    expect(externalLink.className).toContain("min-h-11");
    expect(externalLink.className).toContain("focus-visible:outline-[3px]");
    // SPEC-71: as ações ficam na barra de baixo do Cabine v2, sem a reserva antiga da engrenagem.
    const actionBar = screen.getByTestId("windy-bar");
    expect(actionBar.contains(retryButton)).toBe(true);
    expect(actionBar.className).not.toContain("pr-28");

    expect(screen.getByText("Carregando mapa do Windy…")).toBeDefined();

    fireEvent.load(screen.getByTitle("Mapa meteorológico Windy"));
    expect(screen.queryByText("Carregando mapa do Windy…")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Abrir no Windy" })).toBeDefined();

    // Timeout não dispara após onLoad vigente
    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS + 1000);
    });
    expect(screen.queryByRole("alert")).toBeNull();

    // Tentar novamente a partir do estado carregado refaz a tentativa (#113 CA3)
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.getByText("Carregando mapa do Windy…")).toBeDefined();
    fireEvent.load(screen.getByTitle("Mapa meteorológico Windy"));
    expect(screen.queryByText("Carregando mapa do Windy…")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("não manda o iframe no HTML do servidor e o monta após a hidratação (#113 CA1)", () => {
    const tree = (
      <PanelScope panelId="windy" current={true}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.appendChild(container);
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.textContent).toContain("Carregando mapa do Windy…");

    let root: Root | undefined;
    act(() => {
      root = hydrateRoot(container, tree);
    });
    fireEvent.load(screen.getByTitle("Mapa meteorológico Windy"));
    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS);
    });
    expect(screen.queryByText("Carregando mapa do Windy…")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    act(() => root?.unmount());
    container.remove();
  });

  it("exibe erro após 15s, encerra erro se onLoad vigente ocorrer depois e reinicia com Tentar novamente", () => {
    render(
      <PanelScope panelId="windy" current={true}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS);
    });
    expect(screen.getByRole("alert").textContent).toBe("O mapa do Windy demorou para responder.");

    // onLoad tardio da montagem vigente encerra o aviso de timeout
    fireEvent.load(screen.getByTitle("Mapa meteorológico Windy"));
    expect(screen.queryByRole("alert")).toBeNull();

    // Tentar novamente reinicia estado de carregamento e novo timeout de 15s
    const firstIframe = screen.getByTitle("Mapa meteorológico Windy");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    const secondIframe = screen.getByTitle("Mapa meteorológico Windy");
    expect(secondIframe).not.toBe(firstIframe);
    expect(screen.getByText("Carregando mapa do Windy…")).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS);
    });
    expect(screen.getByRole("alert").textContent).toBe("O mapa do Windy demorou para responder.");
  });

  it("cancela o timeout ao desmontar e remonta ao alterar weatherLocation", () => {
    const clearTimeoutSpy = vi.spyOn(window, "clearTimeout");
    const { rerender } = render(
      <PanelScope panelId="windy" current={true}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    const firstIframe = screen.getByTitle("Mapa meteorológico Windy");
    rerender(
      <PanelScope panelId="windy" current={true}>
        <WindyMapPanel location={RECIFE} />
      </PanelScope>,
    );
    const secondIframe = screen.getByTitle("Mapa meteorológico Windy");
    expect(secondIframe).not.toBe(firstIframe);
    expect(secondIframe.getAttribute("src")).toContain("lat=-8.05");
    expect(clearTimeoutSpy).toHaveBeenCalled();

    // Desmontar cancela o timeout sem disparar erro depois
    rerender(
      <PanelScope panelId="windy" current={false}>
        <WindyMapPanel location={RECIFE} />
      </PanelScope>,
    );
    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS + 1000);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reinicia estado de carregamento e novo timeout ao desmontar após onLoad e remontar na mesma localização", () => {
    const { rerender } = render(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    fireEvent.load(screen.getByTitle("Mapa meteorológico Windy"));
    expect(screen.queryByText("Carregando mapa do Windy…")).toBeNull();

    // Sai do painel e volta na mesma localização
    rerender(
      <PanelScope panelId="windy" current={false} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );
    rerender(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    expect(screen.getByText("Carregando mapa do Windy…")).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS);
    });
    expect(screen.getByRole("alert").textContent).toBe("O mapa do Windy demorou para responder.");
  });

  it("limpa erro de timeout ao desmontar (modo noturno ou aba oculta) e remonta em carregamento", () => {
    const { rerender } = render(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS);
    });
    expect(screen.getByRole("alert").textContent).toBe("O mapa do Windy demorou para responder.");

    // Modo noturno desmonta e ao sair volta em estado de carregamento
    rerender(
      <PanelScope panelId="windy" current={true} nightModeActive={true}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );
    rerender(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Carregando mapa do Windy…")).toBeDefined();

    // Timeout novamente e oculta/reexibe a aba
    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS);
    });
    expect(screen.getByRole("alert")).toBeDefined();

    setDocumentVisibility("hidden");
    setDocumentVisibility("visible");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Carregando mapa do Windy…")).toBeDefined();
  });

  it("funciona sob React Strict Mode sem duplicar timers nem perder estado de carregamento", () => {
    render(
      <StrictMode>
        <PanelScope panelId="windy" current={true}>
          <WindyMapPanel location={BRASILIA} />
        </PanelScope>
      </StrictMode>,
    );

    expect(screen.getByText("Carregando mapa do Windy…")).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS - 1);
    });
    expect(screen.queryByRole("alert")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole("alert")).toBeDefined();
  });

  it("cancela timers na desmontagem definitiva sem efeitos pendentes", () => {
    const clearTimeoutSpy = vi.spyOn(window, "clearTimeout");
    const { unmount } = render(
      <PanelScope panelId="windy" current={true}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS + 5000);
    });
  });

  it("não remonta nem reinicia o timeout em re-renders comuns do mesmo painel", () => {
    const { rerender } = render(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={BRASILIA} />
      </PanelScope>,
    );

    const firstIframe = screen.getByTitle("Mapa meteorológico Windy");
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    rerender(
      <PanelScope panelId="windy" current={true} nightModeActive={false}>
        <WindyMapPanel location={{ ...BRASILIA }} />
      </PanelScope>,
    );
    expect(screen.getByTitle("Mapa meteorológico Windy")).toBe(firstIframe);

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.getByRole("alert").textContent).toBe("O mapa do Windy demorou para responder.");
  });

  describe("Cabine v2 (SPEC-71)", () => {
    it("mostra o local na barra de baixo, numa linha, com o nome inteiro no title (CA5)", () => {
      const longName = "Santo Antônio do Descoberto das Palmeiras";
      render(
        <PanelScope panelId="windy" current={true}>
          <WindyMapPanel location={{ ...BRASILIA, name: longName }} />
        </PanelScope>,
      );
      const bar = screen.getByTestId("windy-bar");
      const location = screen.getByTestId("windy-location");
      expect(bar.contains(location)).toBe(true);
      expect(location.textContent).toBe(longName);
      expect(location.getAttribute("title")).toBe(longName);
      expect(location.className).toContain("truncate");
    });

    it("põe o carregamento e a demora na barra de baixo, nunca na moldura do mapa (CA2, CA5)", () => {
      render(
        <PanelScope panelId="windy" current={true}>
          <WindyMapPanel location={BRASILIA} />
        </PanelScope>,
      );
      const bar = screen.getByTestId("windy-bar");
      const frame = screen.getByTestId("windy-frame");
      expect(bar.contains(screen.getByRole("status"))).toBe(true);

      act(() => {
        vi.advanceTimersByTime(WINDY_LOAD_TIMEOUT_MS);
      });
      const alert = screen.getByRole("alert");
      expect(bar.contains(alert)).toBe(true);
      expect(alert.className).toContain("text-v2-danger");
      // A moldura só tem o iframe e as cantoneiras decorativas.
      expect(frame.textContent).toBe("");
      expect(frame.querySelector("iframe")).not.toBeNull();
      for (const corner of screen.getAllByTestId("windy-corner")) {
        expect(corner.getAttribute("aria-hidden")).toBe("true");
      }
    });

    it("mantém a moldura e a barra com o iframe desmontado (CA4)", () => {
      render(
        <PanelScope panelId="windy" current={false}>
          <WindyMapPanel location={BRASILIA} />
        </PanelScope>,
      );
      expect(screen.queryByTitle("Mapa meteorológico Windy")).toBeNull();
      expect(screen.getByTestId("windy-frame")).toBeDefined();
      expect(screen.getByTestId("windy-location").textContent).toBe("Brasília");
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeDefined();
    });

    it("usa as classes v2 nas ações e no estado sem local (CA9, CA11)", () => {
      const { unmount } = render(
        <PanelScope panelId="windy" current={true}>
          <WindyMapPanel location={BRASILIA} />
        </PanelScope>,
      );
      for (const action of [
        screen.getByRole("button", { name: "Tentar novamente" }),
        screen.getByRole("link", { name: "Abrir no Windy" }),
      ]) {
        expect(action.className).toContain("focus-visible:outline-v2-focus");
        expect(action.className).toContain("whitespace-nowrap");
      }
      unmount();

      render(
        <PanelScope panelId="windy" current={true}>
          <WindyMapPanel location={null} />
        </PanelScope>,
      );
      expect(screen.getByText("Escolha a cidade em Configurações.")).toBeDefined();
      const link = screen.getByRole("link", { name: "Configurar" });
      expect(link.className).toContain("h-11");
      expect(link.className).toContain("bg-v2-control");
      expect(link.className).toContain("focus-visible:outline-v2-focus");
      expect(screen.queryByTestId("windy-bar")).toBeNull();
    });
  });
});
