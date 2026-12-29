import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdentityProvider } from "@/components/cabine-v2/identity-context";
import type { AgendaEvent } from "@/lib/agenda/types";
import { composite, contrastRatio, resolveColor } from "@/lib/cabine-v2/contrast";
import { EXPLICIT_ACCENTS, PALETTES } from "@/lib/cabine-v2/tokens";
import { ACCENTS, THEMES } from "@/lib/preferences/options";

import { COMPLETION_PULSE_MS, ScifiCompletionAlarm } from "./completion-alarm";
import { ScifiEventAlarm } from "./event-alarm";
import { ScifiCommandButton, ScifiDial, ScifiOption } from "./productivity";
import { ScifiAttentionStatus, ScifiTaskCheck } from "./panels";
import { ScifiForecastChart, ScifiWindyTerminal } from "./panels-media";
import { ScifiCard } from "./today";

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

const withIdentity = (children: ReactNode) => (
  <IdentityProvider identity="scifi" theme="dark" alertSound userId="u1">
    {children}
  </IdentityProvider>
);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("compromisso começando (CA7 da #130)", () => {
  it("acende no minuto do início e apaga em 15 s", () => {
    render(withIdentity(<ScifiEventAlarm events={[EVENT]} now={START} />));
    expect(screen.getByRole("alert").textContent).toContain("Reunião");
    act(() => vi.advanceTimersByTime(14_900));
    expect(screen.queryByRole("alert")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("conclusão do pomodoro e do timer (CA7 e CA12 da #130)", () => {
  it("pulsa por 30 s e depois fica na tela, parada", () => {
    render(<ScifiCompletionAlarm kinds={["pomodoro"]} sound={false} onDismiss={() => {}} />);
    const dialog = screen.getByRole("alertdialog", { name: "Concluído" });
    expect(dialog.textContent).toContain("Pomodoro concluído");
    expect(dialog.getAttribute("data-pulse")).toBe("true");
    act(() => vi.advanceTimersByTime(COMPLETION_PULSE_MS));
    expect(dialog.getAttribute("data-pulse")).toBe("false");
    expect(dialog.className).not.toContain("sf-pulse");
    expect(dialog.isConnected).toBe(true);
  });

  it("Reconhecer e Esc dispensam; Abrir também leva ao painel", () => {
    const onDismiss = vi.fn();
    const onOpenPanel = vi.fn();
    render(
      <ScifiCompletionAlarm
        kinds={["timer"]}
        sound={false}
        onDismiss={onDismiss}
        onOpenPanel={onOpenPanel}
      />,
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Reconhecer" }));
    fireEvent.click(screen.getByRole("button", { name: "Reconhecer" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onOpenPanel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(onOpenPanel).toHaveBeenCalledTimes(1);
  });
});

describe("peças do kit (CA4 da #130)", () => {
  it("a barra tem 20 células, com o que falta, fora do leitor de tela", () => {
    render(<ScifiDial text="12:30" fraction={0.5} label="Foco" />);
    const bar = screen.getByTestId("scifi-progress");
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(bar.textContent).toBe(`[${"=".repeat(10)}${" ".repeat(10)}]50%`);
    expect(screen.getByTestId("productivity-clock").textContent).toBe("12:30");
  });

  it("comandos e opções são botões, com `aria-pressed` só nas opções", () => {
    const onClick = vi.fn();
    render(
      <>
        <ScifiCommandButton icon="play" primary disabled={false} onClick={onClick}>
          Iniciar
        </ScifiCommandButton>
        <ScifiOption aria-pressed>Foco</ScifiOption>
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Foco", pressed: true })).toBeTruthy();
  });

  it("o cartão é uma região com título, e o cursor é decorativo", () => {
    render(
      <ScifiCard title="Tarefas do dia" cursor>
        <p>Nada</p>
      </ScifiCard>,
    );
    expect(screen.getByRole("region", { name: "Tarefas do dia" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Tarefas do dia", level: 3 })).toBeTruthy();
    expect(screen.getByTestId("scifi-cursor").getAttribute("aria-hidden")).toBe("true");
  });
});

describe("Tarefas e Central de Atenção (CA1 e CA2 da #132)", () => {
  it("o checkbox é decorativo, vazio ou marcado", () => {
    const { rerender } = render(<ScifiTaskCheck phase="idle" />);
    expect(screen.getByTestId("scifi-check").getAttribute("data-state")).toBe("unchecked");
    rerender(<ScifiTaskCheck phase="armed" />);
    expect(screen.getByTestId("scifi-check").getAttribute("data-state")).toBe("checked");
    expect(screen.getByTestId("scifi-check").getAttribute("aria-hidden")).toBe("true");
  });

  it("o Status Grid mostra o total e as seis categorias, com o crítico em destaque", () => {
    const counts = {
      escalated: 1,
      external_action: 0,
      ci_failed: 0,
      spec_awaiting_approval: 120,
      awaiting_info: 0,
      ready_for_review: 0,
    };
    render(<ScifiAttentionStatus summary={{ total: 121, counts }} />);
    expect(screen.getByRole("group", { name: "Precisa de você" })).toBeTruthy();
    expect(screen.getByTestId("attention-total").textContent).toBe("99+");
    const status = (category: string) =>
      screen.getByTestId(`attention-count-${category}`).getAttribute("data-status");
    expect(status("escalated")).toBe("CRITICAL");
    expect(status("external_action")).toBe("OFFLINE");
    expect(status("spec_awaiting_approval")).toBe("ACTIVE");
    expect(screen.getByTestId("attention-count-escalated").textContent).toContain("Escalonadas");
  });

  it("sem dados, o resumo fica vazio", () => {
    render(<ScifiAttentionStatus summary={null} />);
    expect(screen.getByTestId("attention-summary").textContent).toBe("");
  });
});

describe("Clima e Mapa Windy (CA1 e CA2 da #134)", () => {
  const day = (min: number | null, max: number | null) => ({
    date: "2026-01-15",
    condition: "clear" as const,
    min,
    max,
  });

  it("o gráfico tem uma linha de mínimas e uma de máximas, sem o dia incompleto", () => {
    render(<ScifiForecastChart days={[day(10, 20), day(null, 25), day(15, 30)]} />);
    const lines = screen.getByTestId("scifi-forecast").querySelectorAll("g");
    expect(lines).toHaveLength(2);
    // Mínima de 10 no pé e máxima de 30 no topo, com a folga de 8.
    expect(lines[0].querySelector("path")?.getAttribute("d")).toBe("M8.0 92.0L92.0 71.0");
    expect(lines[1].querySelector("path")?.getAttribute("d")).toBe("M8.0 50.0L92.0 8.0");
  });

  it("com menos de dois dias completos, não há gráfico", () => {
    render(<ScifiForecastChart days={[day(10, 20), day(null, 25)]} />);
    expect(screen.queryByTestId("scifi-forecast")).toBeNull();
  });

  it("o terminal só mostra a falha depois da demora, fora do leitor de tela", () => {
    const { rerender } = render(<ScifiWindyTerminal status="loading" />);
    const terminal = screen.getByTestId("scifi-terminal");
    expect(terminal.getAttribute("aria-hidden")).toBe("true");
    expect(terminal.textContent).not.toContain("sem resposta");
    rerender(<ScifiWindyTerminal status="timeout" />);
    expect(terminal.textContent).toContain("sem resposta");
  });
});

// CA13: a linha de varredura escurece o algarismo e o fundo; o relógio continua com 4,5:1 com a cor
// da identidade e com cada cor de ação.
it.each(THEMES.map(({ code }) => code))(
  "o relógio tem 4,5:1 sob as linhas de varredura no tema %s (CA13 da #130)",
  (theme) => {
    const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
    const body = css.split(`[data-identity="scifi"].${theme} {`)[1].split("}")[0];
    const alpha = Number(body.match(/--scifi-scan:\s*([\d.]+)/)?.[1]);
    expect(alpha).toBeGreaterThan(0);
    const scan = { r: 0, g: 0, b: 0, alpha };
    const surface = composite(scan, resolveColor(PALETTES.scifi[theme].surface));
    const colors = [
      PALETTES.scifi[theme].accent,
      ...ACCENTS.map(({ code }) => EXPLICIT_ACCENTS[theme][code].accent),
    ];
    for (const color of colors) {
      expect(
        contrastRatio(composite(scan, resolveColor(color)), surface),
        color,
      ).toBeGreaterThanOrEqual(4.5);
    }
  },
);

// CA2: o âmbar de aviso, que só existe nesta identidade.
it.each(THEMES.map(({ code }) => code))("o aviso tem 4,5:1 no tema %s (CA2 da #130)", (theme) => {
  const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
  const body = css.split(`[data-identity="scifi"].${theme} {`)[1].split("}")[0];
  const warn = resolveColor(body.match(/--scifi-warn:\s*([^;]+);/)![1]);
  for (const background of ["canvas", "surface", "surface-raised"] as const) {
    expect(
      contrastRatio(warn, resolveColor(PALETTES.scifi[theme][background])),
    ).toBeGreaterThanOrEqual(4.5);
  }
});
