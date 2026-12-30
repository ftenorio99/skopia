import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetNightModeClock } from "@/components/night-mode/clock-store";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { defineSource } from "@/lib/runtime/define-source";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";
import { createFakeStorage } from "@/test/fake-storage";

import { PanelDeck } from "./panel-deck";

const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>();
const source = defineSource({
  key: "demo",
  fetcher,
  intervalMs: 5_000,
  staleAfterMs: 30_000,
  cache: true,
});

function SourcePanel() {
  const snapshot = useSource(source);
  return (
    <div>
      <p data-testid="data">{snapshot.data}</p>
      <SourceStatus snapshot={snapshot} />
      <button type="button" onClick={snapshot.refresh}>
        Atualizar
      </button>
    </div>
  );
}

const panels = [
  { id: "a", title: "Um", content: <p>sem fonte</p> },
  { id: "b", title: "Dois", content: <SourcePanel /> },
];

let visibility: DocumentVisibilityState;
let storage: Storage;

beforeEach(() => {
  resetNightModeClock();
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  fetcher.mockReset().mockResolvedValue("dado");
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  storage = createFakeStorage();
  vi.spyOn(window, "localStorage", "get").mockReturnValue(storage);
});

afterEach(() => {
  cleanup();
  resetNightModeClock();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const advance = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const status = () => screen.getByRole("status", { hidden: true }).textContent;
const click = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name, hidden: true })));

async function setVisibility(value: DocumentVisibilityState) {
  visibility = value;
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
}

describe("PanelDeck", () => {
  it("só busca quando o painel da fonte é o atual", async () => {
    render(<PanelDeck userId="A" panels={panels} />);
    await advance(60_000);
    expect(fetcher).not.toHaveBeenCalled();
    expect(status()).toBe("Pausado");

    await click("Ir para o painel Dois");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(status()).toBe("Atualizado agora");
    expect(screen.getByTestId("data").textContent).toBe("dado");
    await advance(5_000);
    expect(fetcher).toHaveBeenCalledTimes(2);

    await click("Ir para o painel Um");
    await advance(60_000);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(status()).toBe("Pausado");

    await click("Ir para o painel Dois");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("começa no painel do índice inicial", async () => {
    render(<PanelDeck userId="A" panels={panels} initialIndex={1} />);
    await advance();

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(status()).toBe("Atualizado agora");
  });

  it("deixa a busca em andamento terminar quando o painel sai da tela", async () => {
    let resolve!: (data: string) => void;
    let signal!: AbortSignal;
    fetcher.mockImplementation((received) => {
      signal = received;
      return new Promise((done) => (resolve = done));
    });
    render(<PanelDeck userId="A" panels={panels} initialIndex={1} />);

    await click("Ir para o painel Um");
    expect(signal.aborted).toBe(false);
    await act(async () => resolve("atrasado"));

    expect(screen.getByTestId("data").textContent).toBe("atrasado");
    await advance(60_000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("pausa com a aba oculta e retoma quando ela volta", async () => {
    render(<PanelDeck userId="A" panels={panels} initialIndex={1} />);
    await advance();

    await setVisibility("hidden");
    expect(status()).toBe("Pausado");
    await advance(60_000);
    expect(fetcher).toHaveBeenCalledTimes(1);

    await setVisibility("visible");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("não busca se a aba já está oculta ao montar", async () => {
    visibility = "hidden";

    render(<PanelDeck userId="A" panels={panels} initialIndex={1} />);
    await advance(60_000);

    expect(fetcher).not.toHaveBeenCalled();
  });

  it("o refresh do hook tenta de novo depois do unauthorized", async () => {
    fetcher.mockRejectedValueOnce(new UnauthorizedError());
    render(<PanelDeck userId="A" panels={panels} initialIndex={1} />);
    await advance();
    expect(status()).toBe("Sem autorização");

    await click("Atualizar");

    expect(status()).toBe("Atualizado agora");
  });

  it("ao montar, apaga o cache de outro usuário e usa o do próprio", async () => {
    storage.setItem("skopia:cache:B:demo", "{}");
    storage.setItem(
      "skopia:cache:A:demo",
      JSON.stringify({ v: 1, fetchedAt: 999_000, data: "do cache" }),
    );
    storage.setItem("outra", "1");

    render(<PanelDeck userId="A" panels={panels} initialIndex={1} />);

    expect(screen.getByTestId("data").textContent).toBe("do cache");
    expect(storage.getItem("skopia:cache:B:demo")).toBeNull();
    expect(storage.getItem("skopia:cache:A:demo")).not.toBeNull();
    expect(storage.getItem("outra")).toBe("1");
  });

  it("funciona no Strict Mode e para de buscar ao desmontar", async () => {
    const view = render(
      <StrictMode>
        <PanelDeck userId="A" panels={panels} initialIndex={1} />
      </StrictMode>,
    );
    await advance();
    expect(status()).toBe("Atualizado agora");
    const calls = fetcher.mock.calls.length;
    await advance(5_000);
    expect(fetcher).toHaveBeenCalledTimes(calls + 1);

    view.unmount();
    await advance(60_000);
    expect(fetcher).toHaveBeenCalledTimes(calls + 1);
  });

  it("renderiza no servidor como carregando, sem buscar", () => {
    const html = renderToString(<PanelDeck userId="A" panels={panels} initialIndex={1} />);

    expect(html).toContain("Carregando…");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("com o modo noturno ativo, cobre o carrossel e pausa o painel atual (CA6, CA9, CA21)", async () => {
    vi.setSystemTime(new Date(2026, 0, 15, 22, 30, 0));
    resetNightModeClock();
    const sourcePanels = [
      { id: "a", title: "Um", content: <SourcePanel /> },
      { id: "b", title: "Dois", content: <p>sem fonte</p> },
    ];

    render(
      <PanelDeck
        userId="A"
        panels={sourcePanels}
        nightMode={{ enabled: true, start: "22:00", end: "06:00" }}
      />,
    );
    await advance(0);

    expect(screen.getByRole("region", { name: "Modo noturno" })).toBeDefined();
    expect(screen.getByText("22:30")).toBeDefined();
    expect(screen.getByRole("link", { name: "Configurações" })).toBeDefined();
    expect(fetcher).not.toHaveBeenCalled();

    const current = () =>
      screen
        .getAllByRole("group", { hidden: true })
        .filter(
          (group) =>
            group.getAttribute("aria-roledescription") === "painel" && !group.hasAttribute("inert"),
        )
        .map((group) => group.getAttribute("aria-label"));
    expect(current()).toEqual(["1 de 2: Um"]);

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(current()).toEqual(["1 de 2: Um"]);
  });

  it("a tela acesa solta no início do horário noturno e volta no fim (#161, CA2, CA6)", async () => {
    const release = vi.fn(async () => {});
    const request = vi.fn(async () =>
      Object.assign(new EventTarget(), { released: false, release }),
    );
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    const deck = (
      <PanelDeck
        userId="A"
        panels={panels}
        nightMode={{ enabled: true, start: "22:00", end: "06:00" }}
      />
    );
    try {
      vi.setSystemTime(new Date(2026, 0, 15, 21, 59, 0));
      const off = render(deck);
      await act(async () => vi.advanceTimersByTimeAsync(0));
      expect(request).not.toHaveBeenCalled();
      off.unmount();

      storage.setItem("skopia:keep-screen-on", "1");
      render(deck);
      await act(async () => vi.advanceTimersByTimeAsync(0));
      expect(request).toHaveBeenCalledTimes(1);
      expect(release).not.toHaveBeenCalled();

      await act(async () => vi.advanceTimersByTimeAsync(60_000));
      expect(screen.getByRole("region", { name: "Modo noturno" })).toBeTruthy();
      expect(release).toHaveBeenCalledTimes(1);
      await act(async () => vi.advanceTimersByTimeAsync(10 * 60_000));
      expect(request).toHaveBeenCalledTimes(1);

      await act(async () => vi.advanceTimersByTimeAsync(8 * 3_600_000));
      expect(request).toHaveBeenCalledTimes(2);
    } finally {
      Reflect.deleteProperty(navigator, "wakeLock");
    }
  });
});
