import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdentityProvider } from "@/components/cabine-v2/identity-context";
import { GlitchText } from "@/components/cosmic-ui/glitch-text";
import * as paths from "@/components/cosmic-ui/paths";
import { SignalMeter } from "@/components/cosmic-ui/signal-meter";
import type { AgendaEvent } from "@/lib/agenda/types";
import { contrastRatio, resolveColor } from "@/lib/cabine-v2/contrast";
import { PALETTES } from "@/lib/cabine-v2/tokens";
import { THEMES } from "@/lib/preferences/options";

import { COMPLETION_PULSE_MS, CosmicCompletionAlarm, CosmicEventAlarm } from "./alarms";
import { CosmicDigits } from "./digits";
import { CosmicAttentionRadar, CosmicTaskCheck } from "./panels";
import { CosmicForecastChart, CosmicWindyTerminal } from "./panels-media";
import { CosmicDial, CosmicOptions, CosmicProductivityLayout } from "./productivity";
import { CosmicCard, CosmicTag } from "./today";

const START = new Date("2026-01-15T10:45:00-03:00");
const EVENT = {
  id: "e1",
  title: "Reunião",
  allDay: false,
  startDate: "2026-01-15",
  endDate: "2026-01-15",
  startTime: "10:45",
  endTime: "11:30",
} as AgendaEvent;
const root = (path: string) => resolve(process.cwd(), path);

const withIdentity = (children: ReactNode) => (
  <IdentityProvider identity="cosmic" theme="dark" alertSound userId="u1">
    {children}
  </IdentityProvider>
);

beforeEach(() => {
  // O jsdom não mede nada: o Frame só precisa do observador para existir.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("avisos (CA7 e CA12 da #138)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  it("o compromisso acende no minuto do início e apaga em 15 s", () => {
    render(withIdentity(<CosmicEventAlarm events={[EVENT]} now={START} />));
    expect(screen.getByRole("alert").textContent).toContain("Reunião");
    act(() => vi.advanceTimersByTime(14_900));
    expect(screen.queryByRole("alert")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a conclusão pulsa por 30 s e depois fica na tela, parada", async () => {
    render(<CosmicCompletionAlarm kinds={["pomodoro"]} sound={false} onDismiss={() => {}} />);
    const dialog = screen.getByRole("alertdialog");
    expect(dialog.textContent).toContain("Pomodoro concluído");
    expect(dialog.querySelector(".cx-pulse")).not.toBeNull();
    await act(async () => vi.advanceTimersByTime(COMPLETION_PULSE_MS));
    expect(dialog.querySelector(".cx-pulse")).toBeNull();
    expect(dialog.isConnected).toBe(true);
  });

  it("Reconhecer dispensa; Abrir também leva ao painel", () => {
    const onDismiss = vi.fn();
    const onOpenPanel = vi.fn();
    render(
      <CosmicCompletionAlarm
        kinds={["timer"]}
        sound={false}
        onDismiss={onDismiss}
        onOpenPanel={onOpenPanel}
      />,
    );
    fireEvent.click(screen.getByText("Reconhecer"));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onOpenPanel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Abrir"));
    expect(onOpenPanel).toHaveBeenCalledTimes(1);
  });
});

describe("título que decodifica (CA4 e CA7 da #138)", () => {
  it("embaralha só para os olhos e termina no texto puro", () => {
    vi.useFakeTimers();
    const { container } = render(<GlitchText text="Produtividade" />);
    expect(container.textContent).toBe("Produtividade");
    act(() => vi.advanceTimersByTime(120));
    expect(container.querySelector(".sr-only")?.textContent).toBe("Produtividade");
    expect(container.querySelector("[aria-hidden]")?.textContent).toHaveLength(13);
    act(() => vi.advanceTimersByTime(600));
    expect(container.innerHTML).toBe("Produtividade");
  });

  it("com movimento reduzido, o texto só está lá", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { container } = render(<GlitchText text="Hoje" />);
    act(() => vi.advanceTimersByTime(120));
    expect(container.innerHTML).toBe("Hoje");
  });
});

describe("peças do kit (CA4 e CA5 da #138)", () => {
  it("cada algarismo fica numa célula, e o texto não se repete", () => {
    const { container } = render(<CosmicDigits text="180:00" />);
    expect(container.textContent).toBe("180:00");
    expect(container.querySelectorAll("[data-digit]")).toHaveLength(5);
  });

  it("a barra tem 20 segmentos, com o que falta, fora do leitor de tela", () => {
    render(<CosmicDial text="12:30" fraction={0.5} label="Foco" />);
    const bar = screen.getByTestId("cosmic-segments");
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(bar.children).toHaveLength(20);
    expect(bar.querySelectorAll("[data-on=true]")).toHaveLength(10);
    expect(screen.getByTestId("productivity-clock").textContent).toBe("12:30");
  });

  it("o Signal Meter acende as barras do nível", () => {
    const { container } = render(<SignalMeter level={2} tone="warn" live={false} />);
    expect(container.querySelectorAll("[data-on=true]")).toHaveLength(2);
  });

  it("opções são botões com `aria-pressed`, num grupo com nome", () => {
    const onSelect = vi.fn();
    render(
      <CosmicOptions
        label="Fases"
        options={[
          { value: "a", content: "Foco" },
          { value: "b", content: "Pausa" },
        ]}
        value="a"
        disabled={false}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByRole("group", { name: "Fases" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Foco", pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pausa", pressed: false }));
    expect(onSelect).toHaveBeenCalledWith("b");
  });

  it("abas com nome, a atual selecionada e o conteúdo ligado a ela", async () => {
    render(
      <CosmicProductivityLayout
        tab="pomodoro"
        onTabChange={() => {}}
        tabs={[
          { id: "pomodoro", label: "Pomodoro", suffix: null },
          { id: "timer", label: "Timer", suffix: null },
        ]}
        footer={null}
      >
        conteúdo
      </CosmicProductivityLayout>,
    );
    await act(async () => {});
    expect(screen.getByRole("tablist", { name: "Modos de produtividade" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Pomodoro", selected: true })).toBeTruthy();
    expect(screen.getByRole("tabpanel", { name: "Pomodoro" }).textContent).toBe("conteúdo");
  });

  it("cartão com nome e contagem; carregando, com o Orbit Loader fora do leitor de tela", () => {
    render(
      <CosmicCard title="Tarefas do dia" count="2 tarefas" loading>
        <CosmicTag tone="overdue">Atrasada</CosmicTag>
      </CosmicCard>,
    );
    const card = screen.getByRole("region", { name: "Tarefas do dia" });
    expect(card.textContent).toBe("Tarefas do dia2 tarefasAtrasada");
    expect(card.querySelector("[data-slot=orbit-loader]")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });
});

describe("Tarefas e Central de Atenção (CA1 e CA2 da #141)", () => {
  it("o checkbox é decorativo, vazio ou marcado", () => {
    const { rerender } = render(<CosmicTaskCheck phase="idle" />);
    expect(screen.getByTestId("cosmic-check").getAttribute("data-state")).toBe("unchecked");
    rerender(<CosmicTaskCheck phase="armed" />);
    expect(screen.getByTestId("cosmic-check").getAttribute("data-state")).toBe("checked");
    expect(screen.getByTestId("cosmic-check").getAttribute("aria-hidden")).toBe("true");
  });

  it("o resumo mostra o total e as seis categorias, e o radar, só as que têm itens", () => {
    const counts = {
      escalated: 1,
      external_action: 0,
      ci_failed: 0,
      spec_awaiting_approval: 120,
      awaiting_info: 0,
      ready_for_review: 0,
    };
    render(<CosmicAttentionRadar summary={{ total: 121, counts }} />);
    const group = screen.getByRole("group", { name: "Precisa de você" });
    expect(screen.getByTestId("attention-total").textContent).toBe("99+");
    expect(screen.getByTestId("attention-count-escalated").textContent).toBe("1 Escalonadas");
    expect(screen.getByTestId("attention-count-ci_failed").textContent).toBe("0 CI falhou");
    const targets = [...group.querySelectorAll("[data-target]")].map((target) => [
      target.getAttribute("data-target"),
      target.getAttribute("data-tone"),
    ]);
    expect(targets).toEqual([
      ["escalated", "danger"],
      ["spec_awaiting_approval", "default"],
    ]);
  });

  it("sem dados, o resumo fica vazio", () => {
    render(<CosmicAttentionRadar summary={null} />);
    expect(screen.getByTestId("attention-summary").textContent).toBe("");
  });
});

describe("Clima e Mapa Windy (CA1 e CA2 da #143)", () => {
  const day = (min: number | null, max: number | null) => ({
    date: "2026-01-15",
    condition: "clear" as const,
    min,
    max,
  });

  it("o gráfico tem uma linha de mínimas e uma de máximas, sem o dia incompleto", () => {
    render(<CosmicForecastChart days={[day(10, 20), day(null, 25), day(15, 30)]} />);
    const chart = screen.getByTestId("cosmic-forecast");
    const line = (key: string) => chart.querySelector(`[data-line="${key}"] path`);
    // Mínima de 10 no pé e máxima de 30 no topo, com a folga de 8.
    expect(line("min")?.getAttribute("d")).toBe("M8.0 92.0L92.0 71.0");
    expect(line("max")?.getAttribute("d")).toBe("M8.0 50.0L92.0 8.0");
  });

  it("com menos de dois dias completos, não há gráfico", () => {
    render(<CosmicForecastChart days={[day(10, 20), day(null, 25)]} />);
    expect(screen.queryByTestId("cosmic-forecast")).toBeNull();
  });

  it("o terminal só mostra a falha depois da demora, fora do leitor de tela", () => {
    const { rerender } = render(<CosmicWindyTerminal status="loading" />);
    const terminal = screen.getByTestId("cosmic-terminal");
    expect(terminal.getAttribute("aria-hidden")).toBe("true");
    expect(terminal.textContent).not.toContain("sem resposta");
    rerender(<CosmicWindyTerminal status="timeout" />);
    expect(terminal.textContent).toContain("sem resposta");
  });
});

it("o âmbar de aviso passa 4,5:1 em todas as superfícies (CA2 da #138)", () => {
  const css = readFileSync(root("src/app/globals.css"), "utf8");
  for (const { code: theme } of THEMES) {
    const block = css.split(`[data-identity="cosmic"].${theme} {`)[1].split("}")[0];
    const warn = resolveColor(/--cosmic-warn: (.+);/.exec(block)![1]);
    const palette = PALETTES.cosmic[theme];
    for (const name of ["canvas", "surface", "surface-raised", "control"] as const) {
      expect(
        contrastRatio(warn, resolveColor(palette[name])),
        `${theme} ${name}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  }
});

it("toda moldura começa num ponto e usa só coordenadas que o desenhista entende (CA3 da #138)", () => {
  for (const [name, frame] of Object.entries(paths)) {
    for (const { path } of frame) {
      expect(path[0][0], name).toBe("M");
      for (const [, x, y] of path) expect(`${x} ${y}`, name).toMatch(/^[\d.%+\- ]+$/);
    }
  }
});

it("cada arquivo do kit cita a origem, o autor e as mudanças, com a MIT na pasta (CA13 da #138)", () => {
  const folder = root("src/components/cosmic-ui");
  expect(readFileSync(resolve(folder, "LICENSE.txt"), "utf8")).toContain(
    "Copyright (c) 2025 Left4code",
  );
  for (const file of readdirSync(folder).filter((name) => /\.tsx?$/.test(name))) {
    const head = readFileSync(resolve(folder, file), "utf8").split("\n").slice(0, 8).join(" ");
    expect(head, file).toMatch(/Cosmic UI/);
    expect(head, file).toMatch(/847dc60|2026-12-29/);
    expect(head, file).toMatch(/LICENSE\.txt/);
    expect(head, file).toMatch(/Mudan/);
  }
});
