import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSource } from "@/components/runtime/use-source";
import { postProductivityAction } from "@/lib/productivity/fetch-productivity";
import type {
  CountdownView,
  PomodoroView,
  ProductivityAction,
  ProductivitySnapshot,
} from "@/lib/productivity/types";
import { HttpError, UnauthorizedError } from "@/lib/runtime/fetch-json";
import type { SourceSnapshot } from "@/lib/runtime/runtime";

import { ProductivityPanel } from "./productivity-panel";

vi.mock("@/components/runtime/use-source", () => ({ useSource: vi.fn() }));
vi.mock("@/lib/productivity/fetch-productivity", () => ({
  fetchProductivity: vi.fn(),
  postProductivityAction: vi.fn(),
}));

const NOW = Date.UTC(2026, 10, 27, 12, 0, 0);
const MIN = 60_000;
const refresh = vi.fn();

function pomodoro(fields: Partial<PomodoroView> = {}): PomodoroView {
  return {
    mode: "focus",
    status: "idle",
    durationMs: 25 * MIN,
    endsAt: null,
    remainingMs: null,
    completedFocus: 2,
    ...fields,
  };
}

function timer(fields: Partial<CountdownView> = {}): CountdownView {
  return { status: "idle", durationMs: 5 * MIN, endsAt: null, remainingMs: null, ...fields };
}

function snapshot(
  fields: Partial<ProductivitySnapshot> = {},
  serverNow = NOW,
): ProductivitySnapshot {
  return {
    pomodoro: pomodoro(),
    timer: timer(),
    durations: { focus: 25, shortBreak: 5, longBreak: 15 },
    serverNow: new Date(serverNow).toISOString(),
    clockOffsetMs: 0,
    ...fields,
  };
}

const iso = (ms: number) => new Date(ms).toISOString();

function show(fields: Partial<SourceSnapshot<ProductivitySnapshot>>) {
  vi.mocked(useSource).mockReturnValue({
    state: "ready",
    data: undefined,
    fetchedAt: NOW,
    error: undefined,
    ...fields,
    refresh,
  } as ReturnType<typeof useSource>);
}

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const tab = (name: RegExp) => screen.getByRole("tab", { name });
const clock = () => screen.getByText(/^\d{2,3}:\d{2}$/).textContent;

async function click(name: string | RegExp) {
  await act(async () => {
    fireEvent.click(button(name));
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  refresh.mockReset();
  vi.mocked(postProductivityAction).mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("aba Pomodoro", () => {
  it("parado mostra a duração cheia, as fases e os marcadores", () => {
    show({ data: snapshot() });
    render(<ProductivityPanel />);

    expect(tab(/^Pomodoro/).getAttribute("aria-selected")).toBe("true");
    expect(clock()).toBe("25:00");
    expect(screen.getByText("Foco", { selector: "p" })).toBeTruthy();
    const phases = screen.getByRole("group", { name: "Fases do pomodoro" });
    expect(
      within(phases)
        .getAllByRole("button")
        .map((item) => [item.textContent, item.getAttribute("aria-pressed")]),
    ).toEqual([
      ["Foco25 min", "true"],
      ["Pausa curta5 min", "false"],
      ["Pausa longa15 min", "false"],
    ]);
    expect(screen.getByText("2 sessões")).toBeTruthy();
    expect(button("Iniciar").disabled).toBe(false);
    expect(button("Reiniciar").disabled).toBe(true);
  });

  it("rodando conta a cada segundo e mostra Pausar e Reiniciar", () => {
    show({
      data: snapshot({ pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 754_000) }) }),
    });
    render(<ProductivityPanel />);
    expect(clock()).toBe("12:34");
    act(() => vi.advanceTimersByTime(1000));
    expect(clock()).toBe("12:33");
    expect(button("Pausar")).toBeTruthy();
    expect(button("Reiniciar").disabled).toBe(false);
  });

  it("pausado mostra o restante parado, Pausado e Continuar", () => {
    show({ data: snapshot({ pomodoro: pomodoro({ status: "paused", remainingMs: 8 * MIN }) }) });
    render(<ProductivityPanel />);
    expect(clock()).toBe("08:00");
    act(() => vi.advanceTimersByTime(5000));
    expect(clock()).toBe("08:00");
    expect(screen.getByText("Pausado")).toBeTruthy();
    expect(button("Continuar")).toBeTruthy();
  });

  it("concluído mostra 00:00, Próxima fase e Dispensar, sem as fases", () => {
    show({ data: snapshot({ pomodoro: pomodoro({ status: "completed", completedFocus: 4 }) }) });
    render(<ProductivityPanel />);
    expect(clock()).toBe("00:00");
    expect(screen.getByText("Concluído")).toBeTruthy();
    expect(screen.getByText("4 sessões")).toBeTruthy();
    expect(button("Próxima fase")).toBeTruthy();
    expect(button("Dispensar")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Fases do pomodoro" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Iniciar" })).toBeNull();
  });

  it("ao chegar a zero mostra Concluído e busca uma vez, sem começar nada", () => {
    show({
      data: snapshot({ pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 2000) }) }),
    });
    render(<ProductivityPanel />);
    act(() => vi.advanceTimersByTime(2000));
    expect(clock()).toBe("00:00");
    expect(screen.getByText("Concluído")).toBeTruthy();
    expect(refresh).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(30_000));
    expect(refresh).toHaveBeenCalledOnce();
    expect(postProductivityAction).not.toHaveBeenCalled();
  });
});

describe("pomodoro e timer independentes (CA18)", () => {
  it("o rótulo da aba de fora mostra o restante ou Concluído", () => {
    show({
      data: snapshot({
        pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 4 * MIN + 12_000) }),
        timer: timer({ status: "completed" }),
      }),
    });
    render(<ProductivityPanel />);
    expect(tab(/^Timer/).textContent).toBe("Timer · Concluído");
    expect(tab(/^Pomodoro/).textContent).toBe("Pomodoro");

    fireEvent.click(tab(/^Timer/));
    expect(tab(/^Pomodoro/).textContent).toBe("Pomodoro · 04:12");
    expect(tab(/^Timer/).textContent).toBe("Timer");
  });

  it("parado ou pausado, a aba de fora leva só o nome", () => {
    show({ data: snapshot({ timer: timer({ status: "paused", remainingMs: MIN }) }) });
    render(<ProductivityPanel />);
    expect(tab(/^Timer/).textContent).toBe("Timer");
  });

  it("trocar de aba não faz requisição nem mexe na contagem", () => {
    show({ data: snapshot() });
    render(<ProductivityPanel />);
    fireEvent.click(tab(/^Timer/));
    fireEvent.click(tab(/^Pomodoro/));
    expect(postProductivityAction).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("ações do timer mandam só o kind timer e a resposta aparece na hora", async () => {
    show({
      data: snapshot({ pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 10 * MIN) }) }),
    });
    vi.mocked(postProductivityAction).mockImplementation(async (action: ProductivityAction) =>
      snapshot(
        {
          pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 10 * MIN) }),
          timer:
            action.action === "start"
              ? timer({ status: "running", endsAt: iso(NOW + 5 * MIN) })
              : timer(),
        },
        NOW + 1,
      ),
    );
    render(<ProductivityPanel />);
    fireEvent.click(tab(/^Timer/));
    await click("Iniciar");
    expect(postProductivityAction).toHaveBeenCalledWith({ kind: "timer", action: "start" });
    expect(clock()).toBe("05:00");
    expect(button("Pausar")).toBeTruthy();
    expect(tab(/^Pomodoro/).textContent).toBe("Pomodoro · 10:00");
  });
});

describe("aba Timer (CA19)", () => {
  it("mostra as quatro durações e marca a atual", async () => {
    show({ data: snapshot({ timer: timer({ durationMs: 10 * MIN }) }) });
    render(<ProductivityPanel />);
    fireEvent.click(tab(/^Timer/));
    const group = screen.getByRole("group", { name: "Durações do timer" });
    expect(
      within(group)
        .getAllByRole("button")
        .map((item) => [item.textContent, item.getAttribute("aria-pressed")]),
    ).toEqual([
      ["5 min", "false"],
      ["10 min", "true"],
      ["15 min", "false"],
      ["30 min", "false"],
    ]);
    expect(clock()).toBe("10:00");
    expect(screen.getByText("Timer", { selector: "p" })).toBeTruthy();
  });

  it("escolher outra duração manda select-duration", async () => {
    show({ data: snapshot({ timer: timer({ status: "running", endsAt: iso(NOW + MIN) }) }) });
    vi.mocked(postProductivityAction).mockResolvedValue(
      snapshot({ timer: timer({ durationMs: 30 * MIN }) }, NOW + 1),
    );
    render(<ProductivityPanel />);
    fireEvent.click(tab(/^Timer/));
    await click("30 min");
    expect(postProductivityAction).toHaveBeenCalledWith({
      kind: "timer",
      action: "select-duration",
      minutes: 30,
    });
    expect(clock()).toBe("30:00");
    expect(button("Iniciar")).toBeTruthy();
  });

  it("concluído mostra só Dispensar", () => {
    show({ data: snapshot({ timer: timer({ status: "completed", durationMs: 15 * MIN }) }) });
    render(<ProductivityPanel />);
    fireEvent.click(tab(/^Timer/));
    expect(clock()).toBe("00:00");
    expect(screen.getByText("Concluído")).toBeTruthy();
    expect(button("Dispensar")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Iniciar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reiniciar" })).toBeNull();
  });
});

describe("ação que falha (CA20)", () => {
  it("mostra o aviso, mantém o último estado do servidor e some na próxima ação certa", async () => {
    show({ data: snapshot() });
    vi.mocked(postProductivityAction).mockRejectedValueOnce(new HttpError(500));
    render(<ProductivityPanel />);

    await click("Iniciar");
    expect(screen.getByRole("alert").textContent).toBe(
      "Não foi possível salvar a ação. Tente de novo.",
    );
    expect(clock()).toBe("25:00");
    expect(button("Iniciar")).toBeTruthy();

    vi.mocked(postProductivityAction).mockResolvedValueOnce(
      snapshot({ pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 25 * MIN) }) }, NOW + 1),
    );
    await click("Iniciar");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button("Pausar")).toBeTruthy();
  });

  it("enquanto a ação espera, os botões da aba ficam desabilitados e um segundo toque não envia", async () => {
    show({ data: snapshot() });
    let resolve: (value: ProductivitySnapshot) => void = () => {};
    vi.mocked(postProductivityAction).mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    render(<ProductivityPanel />);
    fireEvent.click(button("Iniciar"));
    fireEvent.click(button("Iniciar"));
    expect(postProductivityAction).toHaveBeenCalledOnce();
    expect(button("Iniciar").disabled).toBe(true);
    expect(button(/^Pausa curta/).disabled).toBe(true);
    await act(async () => resolve(snapshot({}, NOW + 1)));
    expect(button("Iniciar").disabled).toBe(false);
  });
});

describe("leitura (CA21, CA27)", () => {
  it("sem dado e com falha, Produtividade indisponível e Tentar de novo", () => {
    show({ state: "error", data: undefined, fetchedAt: undefined, error: new HttpError(500) });
    render(<ProductivityPanel />);
    expect(screen.getByText("Produtividade indisponível.")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    fireEvent.click(button("Tentar de novo"));
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("com cache e falha, mostra o último estado e o SourceStatus de erro", () => {
    show({ state: "error", data: snapshot(), error: new HttpError(500) });
    render(<ProductivityPanel />);
    expect(clock()).toBe("25:00");
    expect(screen.getByRole("status").textContent).toBe("Erro ao atualizar");
  });

  it("sem sessão, Sessão encerrada com Entrar", () => {
    show({ state: "unauthorized", data: snapshot(), error: new UnauthorizedError() });
    render(<ProductivityPanel />);
    expect(screen.getByRole("alert").textContent).toBe("Sessão encerrada.");
    expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe("/login");
  });

  it("sem dado e sem sessão, Sessão encerrada sem Tentar de novo", () => {
    show({ state: "unauthorized", data: undefined, error: new UnauthorizedError() });
    render(<ProductivityPanel />);
    expect(screen.getByText("Sessão encerrada.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it("uma busca mais nova vale sobre a resposta de uma ação antiga", async () => {
    show({ data: snapshot() });
    vi.mocked(postProductivityAction).mockResolvedValue(
      snapshot({ pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 25 * MIN) }) }, NOW + 1),
    );
    const view = render(<ProductivityPanel />);
    await click("Iniciar");
    expect(button("Pausar")).toBeTruthy();

    show({
      data: snapshot(
        { pomodoro: pomodoro({ status: "paused", remainingMs: 20 * MIN }) },
        NOW + 5000,
      ),
    });
    view.rerender(<ProductivityPanel />);
    expect(button("Continuar")).toBeTruthy();
    expect(clock()).toBe("20:00");
  });
});

describe("Cabine v2 (SPEC-68)", () => {
  const arc = () => screen.queryByTestId("productivity-arc");

  it("contador na fonte display com algarismos tabulares, dentro do tabpanel (CA2)", () => {
    show({ data: snapshot() });
    render(<ProductivityPanel />);
    const counter = within(screen.getByRole("tabpanel")).getByText("25:00");
    expect(counter.className).toContain("font-v2-display");
    expect(counter.className).toContain("tabular-nums");
  });

  it("o anel acompanha o número: cheio parado, metade rodando e vazio concluído (CA3)", async () => {
    show({ data: snapshot() });
    const { unmount } = render(<ProductivityPanel />);
    expect(screen.getByTestId("productivity-ring").getAttribute("aria-hidden")).toBe("true");
    expect(arc()?.getAttribute("data-fraction")).toBe("1.0000");
    unmount();

    show({
      data: snapshot({ pomodoro: pomodoro({ status: "running", endsAt: iso(NOW + 750_000) }) }),
    });
    render(<ProductivityPanel />);
    expect(clock()).toBe("12:30");
    expect(arc()?.getAttribute("data-fraction")).toBe("0.5000");
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(clock()).toBe("11:30");
    expect(arc()?.getAttribute("data-fraction")).toBe("0.4600");
    cleanup();

    show({ data: snapshot({ pomodoro: pomodoro({ status: "completed" }) }) });
    render(<ProductivityPanel />);
    expect(arc()).toBeNull();
  });

  it("pausado: o anel fica no restante e Pausado vai para a linha de estado (CA3, CA8)", () => {
    show({ data: snapshot({ pomodoro: pomodoro({ status: "paused", remainingMs: 8 * MIN }) }) });
    render(<ProductivityPanel />);
    expect(arc()?.getAttribute("data-fraction")).toBe("0.3200");
    expect(screen.getByText("Pausado").tagName).toBe("P");
    expect(screen.getByText("Foco", { selector: "p" }).textContent).toBe("Foco");
  });

  it("abas preenchidas na atual e com o restante na de fora (CA4)", () => {
    show({
      data: snapshot({ timer: timer({ status: "running", endsAt: iso(NOW + 252_000) }) }),
    });
    render(<ProductivityPanel />);
    expect(tab(/^Pomodoro/).className).toContain("bg-v2-accent");
    expect(tab(/^Timer/).className).toContain("bg-v2-control");
    expect(tab(/^Timer/).textContent).toBe("Timer · 04:12");
  });

  it("controles com ícone decorativo e o texto como nome (CA5)", () => {
    show({ data: snapshot() });
    render(<ProductivityPanel />);
    for (const name of ["Iniciar", "Reiniciar"]) {
      const svg = button(name).querySelector("svg");
      expect(svg?.getAttribute("aria-hidden")).toBe("true");
    }
    expect(button("Iniciar").className).toContain("bg-v2-accent");
  });

  it("sem dado e com falha, o bloco v2 com Tentar de novo (CA8)", () => {
    show({ state: "error", error: new HttpError(500) });
    render(<ProductivityPanel />);
    const empty = screen.getByTestId("productivity-empty");
    expect(within(empty).getByText("Produtividade indisponível.")).toBeTruthy();
    expect(within(empty).getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });
});
