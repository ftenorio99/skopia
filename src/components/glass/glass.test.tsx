import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdentityProvider } from "@/components/cabine-v2/identity-context";
import type { AgendaEvent } from "@/lib/agenda/types";
import { contrastRatio, resolveColor } from "@/lib/cabine-v2/contrast";
import { EXPLICIT_ACCENTS, PALETTES } from "@/lib/cabine-v2/tokens";
import { THEMES } from "@/lib/preferences/options";
import type { WeatherDay } from "@/lib/weather/types";

import { COMPLETION_PULSE_MS, GlassCompletionAlarm, GlassEventAlarm } from "./alarms";
import { GlassForecastChart, GlassWindyBackdrop } from "./panels-media";
import { GlassAttentionIcon, GlassTaskCheck } from "./panels";
import {
  GlassCommandButton,
  GlassDial,
  GlassOptions,
  GlassProductivityLayout,
  GlassSessionSteps,
} from "./productivity";
import { GlassPage } from "./shell";
import { GlassCard, GlassTag } from "./today";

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
const css = readFileSync(root("src/components/glass/glass.css"), "utf8");
const panelsCss = readFileSync(root("src/components/glass/panels.css"), "utf8");
const mediaCss = readFileSync(root("src/components/glass/panels-media.css"), "utf8");
const formsCss = readFileSync(root("src/components/glass/forms.css"), "utf8");
const kitCss = readFileSync(root("src/components/glass-ui/kit.css"), "utf8");

const withIdentity = (children: ReactNode) => (
  <IdentityProvider identity="glass" theme="dark" alertSound userId="u1">
    {children}
  </IdentityProvider>
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("avisos (CA7 e CA13 da #140)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  it("o compromisso acende no minuto do início, com o brilho na borda, e apaga em 15 s", () => {
    render(withIdentity(<GlassEventAlarm events={[EVENT]} now={START} />));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Compromisso começandoReunião");
    expect(alert.className).toContain("gl-pulse-glow");
    act(() => vi.advanceTimersByTime(14_900));
    expect(screen.queryByRole("alert")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a conclusão pulsa por 30 s e depois fica na tela, parada", () => {
    render(<GlassCompletionAlarm kinds={["pomodoro"]} sound={false} onDismiss={() => {}} />);
    const dialog = screen.getByRole("alertdialog", { name: "Concluído" });
    expect(dialog.textContent).toContain("Pomodoro concluído");
    expect(dialog.className).toContain("gl-pulse-glow");
    act(() => vi.advanceTimersByTime(COMPLETION_PULSE_MS));
    expect(dialog.className).not.toContain("gl-pulse-glow");
    expect(dialog.isConnected).toBe(true);
  });

  it("Reconhecer e Esc dispensam; Abrir também leva ao painel", () => {
    const onDismiss = vi.fn();
    const onOpenPanel = vi.fn();
    render(
      <GlassCompletionAlarm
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

describe("peças do kit (CA3, CA4 e CA7 da #140)", () => {
  it("o anel mostra o que falta e some no zero, fora do leitor de tela", () => {
    const { rerender } = render(<GlassDial text="12:30" fraction={0.5} label="Foco" />);
    const ring = screen.getByTestId("glass-ring");
    expect(ring.getAttribute("aria-hidden")).toBe("true");
    const arc = ring.querySelectorAll("circle")[2];
    const length = Number(arc.getAttribute("stroke-dasharray"));
    expect(Number(arc.getAttribute("stroke-dashoffset")) / length).toBeCloseTo(0.5, 5);
    expect(screen.getByTestId("productivity-clock").textContent).toBe("12:30");
    rerender(<GlassDial text="00:00" fraction={0} label="Foco" />);
    expect(ring.querySelectorAll("circle")).toHaveLength(1);
  });

  it("os passos marcam as sessões feitas e a atual, só como desenho", () => {
    const { container } = render(<GlassSessionSteps filled={2} />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    const states = [...container.querySelectorAll("[data-status]")].map((step) =>
      step.getAttribute("data-status"),
    );
    expect(states).toEqual(["completed", "completed", "active", "pending"]);
  });

  it("as opções são um grupo de rádios com nome", () => {
    const onSelect = vi.fn();
    render(
      <GlassOptions
        label="Fases do pomodoro"
        options={[
          { value: "focus", content: "Foco" },
          { value: "short-break", content: "Pausa curta" },
        ]}
        value="focus"
        disabled={false}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByRole("radiogroup", { name: "Fases do pomodoro" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Foco", checked: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Pausa curta" }));
    expect(onSelect).toHaveBeenCalledWith("short-break");
  });

  it("as setas na aba não chegam ao carrossel", () => {
    const onWindowKey = vi.fn();
    window.addEventListener("keydown", onWindowKey);
    render(
      <GlassProductivityLayout
        tab="pomodoro"
        onTabChange={() => {}}
        tabs={[
          { id: "pomodoro", label: "Pomodoro", suffix: null },
          { id: "timer", label: "Timer", suffix: null },
        ]}
        footer={null}
      >
        conteúdo
      </GlassProductivityLayout>,
    );
    fireEvent.keyDown(screen.getByRole("tab", { name: "Pomodoro" }), { key: "ArrowRight" });
    expect(onWindowKey).not.toHaveBeenCalled();
    window.removeEventListener("keydown", onWindowKey);
  });

  it("o botão faz a onda ao toque, e ela some", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    render(
      <GlassCommandButton icon="play" primary disabled={false} onClick={onClick}>
        Iniciar
      </GlassCommandButton>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByTestId("glass-ripple").getAttribute("aria-hidden")).toBe("true");
    act(() => vi.advanceTimersByTime(600));
    expect(screen.queryByTestId("glass-ripple")).toBeNull();
  });

  it("o cartão é uma região com título e mostra o carregamento", () => {
    render(
      <GlassCard title="Tarefas do dia" count="2 tarefas" loading>
        <GlassTag tone="overdue">Atrasada</GlassTag>
      </GlassCard>,
    );
    const card = screen.getByRole("region", { name: "Tarefas do dia" });
    expect(screen.getByRole("heading", { name: "Tarefas do dia", level: 3 })).toBeTruthy();
    expect(card.textContent).toBe("Tarefas do dia2 tarefasAtrasada");
    expect(screen.getByTestId("glass-loading").children).toHaveLength(2);
  });

  it("as luzes param com a página oculta (CA8)", () => {
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    render(<GlassPage />);
    const background = screen.getByTestId("glass-background");
    expect(background.getAttribute("aria-hidden")).toBe("true");
    expect(background.getAttribute("data-paused")).toBe("false");
    hidden.mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(background.getAttribute("data-paused")).toBe("true");
  });
});

// CA2: as quatro luzes empilhadas com força total sobre a cor mais viva do degradê, um ponto pior que qualquer
// um da tela, porque elas só chegam à força total no próprio centro.
describe.each(THEMES.map(({ code }) => code))("contraste sobre as luzes no tema %s", (theme) => {
  const body = css.split(`[data-identity="glass"].${theme} {`)[1].split("}")[0];
  const token = (name: string) => body.match(new RegExp(`--${name}:\\s*([^;]+);`))![1];
  const palette = PALETTES.glass[theme];
  const lights = [1, 2, 3, 4].reduce(
    (background, index) => resolveColor(token(`orb-${index}`), background),
    resolveColor(token("bg-via")),
  );
  const card = resolveColor(palette.surface, lights);
  const accents = [
    palette.accent,
    ...Object.values(EXPLICIT_ACCENTS[theme]).map(({ accent }) => accent),
  ];

  it("direto no fundo, o texto tem 4,5:1 e o foco, 3:1", () => {
    for (const text of [palette.foreground, palette.muted]) {
      expect(contrastRatio(resolveColor(text), lights), text).toBeGreaterThanOrEqual(4.5);
    }
    for (const accent of accents) {
      expect(contrastRatio(resolveColor(accent), lights), accent).toBeGreaterThanOrEqual(3);
    }
  });

  it("no vidro e no controle sobre ele, toda cor de texto tem 4,5:1", () => {
    const control = resolveColor(palette.control, card);
    const colors = [
      palette.foreground,
      palette.muted,
      palette.danger,
      token("status-away"),
      ...accents,
    ];
    for (const background of [card, control]) {
      for (const color of colors) {
        expect(contrastRatio(resolveColor(color), background), color).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("sobre o próprio tom, a etiqueta de erro tem 4,5:1, e os ícones, 3:1 (CA6 da #148)", () => {
    const onTint = (color: string, share: number) =>
      contrastRatio(
        resolveColor(color),
        resolveColor(color.replace(/\)$/, ` / ${share / 100})`), card),
      );
    expect(panelsCss).toContain("color-mix(in oklab, currentColor 10%, transparent)");
    expect(onTint(palette.danger, 10)).toBeGreaterThanOrEqual(4.5);
    expect(kitCss).toContain("color-mix(in oklab, currentColor 14%, transparent)");
    for (const color of [palette.danger, token("status-online"), ...accents]) {
      expect(onTint(color, 14), color).toBeGreaterThanOrEqual(3);
    }
  });

  it("no diálogo, o texto tem 4,5:1 sobre qualquer capa de disco e também sem o desfoque (CA5, CA6 da #152)", () => {
    const veil = formsCss.match(
      new RegExp(`\\.${theme} dialog::backdrop \\{\\s*background: ([^;]+);`),
    )![1];
    expect(veil).toBe(token("modal-overlay"));
    const glass = ["oklch(0 0 0)", "oklch(1 0 0)"].map((cover) =>
      resolveColor(token("modal-bg"), resolveColor(veil, resolveColor(cover))),
    );
    for (const background of [...glass, resolveColor(token("alert-bg"))]) {
      for (const color of [palette.foreground, palette.muted, palette.danger]) {
        expect(contrastRatio(resolveColor(color), background), color).toBeGreaterThanOrEqual(4.5);
      }
      const badge = resolveColor(palette.control, background);
      for (const color of accents) {
        expect(contrastRatio(resolveColor(color), badge), color).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("nos campos dentro de um bloco da seção, o texto tem 4,5:1 (CA5 da #152)", () => {
    const field = [1, 2].reduce((background) => resolveColor(palette.control, background), card);
    for (const color of [palette.foreground, palette.muted]) {
      expect(contrastRatio(resolveColor(color), field), color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("o botão principal tem 4,5:1 nas duas pontas do degradê", () => {
    for (const end of ["btn-from", "btn-to"]) {
      expect(
        contrastRatio(resolveColor(token("btn-text")), resolveColor(token(end))),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("Tarefas e Central de Atenção (CA1 e CA2 da #148)", () => {
  it("a caixa é decorativa, vazia ou marcada", () => {
    const { rerender } = render(<GlassTaskCheck phase="idle" />);
    const check = () => screen.getByTestId("glass-check");
    expect(check().getAttribute("data-state")).toBe("unchecked");
    expect(check().getAttribute("aria-hidden")).toBe("true");
    for (const phase of ["armed", "pending", "done"] as const) {
      rerender(<GlassTaskCheck phase={phase} />);
      expect(check().getAttribute("data-state"), phase).toBe("checked");
    }
  });

  it("o ícone segue a categoria do item e fica fora do leitor de tela", () => {
    for (const [category, type] of [
      ["escalated", "error"],
      ["ready_for_review", "info"],
      ["in_progress", "info"],
      ["done", "success"],
    ] as const) {
      const { container } = render(<GlassAttentionIcon category={category} />);
      const icon = container.querySelector("[data-slot=notification-icon]")!;
      expect(icon.getAttribute("data-type"), category).toBe(type);
      expect(icon.getAttribute("aria-hidden")).toBe("true");
      cleanup();
    }
  });
});

describe("Clima e Mapa Windy (CA1 e CA2 da #150)", () => {
  const day = (min: number | null, max: number | null) =>
    ({ date: "2026-01-15", condition: "clear", min, max }) as WeatherDay;
  const heights = () =>
    [...screen.getByTestId("glass-forecast").children].map((bar) => [
      (bar as HTMLElement).style.height,
      bar.hasAttribute("data-max"),
    ]);

  it("as barras vão da menor mínima à maior máxima, também abaixo de zero", () => {
    render(<GlassForecastChart days={[day(-10, 0), day(-5, 10), day(-10, -10)]} />);
    expect(heights()).toEqual([
      ["50%", false],
      ["100%", true],
      ["12%", false],
    ]);
    expect(screen.getByTestId("glass-forecast").getAttribute("aria-hidden")).toBe("true");
  });

  it("dia sem máxima fica fora, e com menos de duas barras não há gráfico", () => {
    render(<GlassForecastChart days={[day(1, 5), day(1, null), day(null, 5)]} />);
    expect(heights()).toHaveLength(2);
    cleanup();
    render(<GlassForecastChart days={[day(1, 5), day(1, null)]} />);
    expect(screen.queryByTestId("glass-forecast")).toBeNull();
  });

  it("o Skeleton só aparece carregando", () => {
    const { container, rerender } = render(<GlassWindyBackdrop status="loading" />);
    const skeleton = () => container.querySelector("[data-slot=skeleton]");
    expect(skeleton()).not.toBeNull();
    for (const status of ["timeout", null] as const) {
      rerender(<GlassWindyBackdrop status={status} />);
      expect(skeleton(), `${status}`).toBeNull();
    }
  });
});

it("só a caixa da conclusão e os diálogos têm `backdrop-filter`, com o prefixo do Safari (CA9 da #140, CA6 da #152)", () => {
  for (const sheet of [kitCss, formsCss]) {
    const rules = sheet.match(/^\s*(-webkit-)?backdrop-filter:.*$/gm)!.map((rule) => rule.trim());
    expect(rules).toEqual(["-webkit-backdrop-filter: blur(24px);", "backdrop-filter: blur(24px);"]);
  }
  for (const sheet of [css, panelsCss, mediaCss]) {
    expect(sheet).not.toMatch(/(^|[\s;-])(backdrop-)?filter:/);
  }
});

it("cada arquivo do kit cita a origem, o commit e a licença (CA14 da #140)", () => {
  const dir = root("src/components/glass-ui");
  for (const file of readdirSync(dir)) {
    const source = readFileSync(resolve(dir, file), "utf8");
    if (file === "LICENSE.txt") {
      expect(source).toContain("Apache License");
      continue;
    }
    const head = source.slice(0, 700);
    for (const mark of ["32d7625", "Apache 2.0", "LICENSE.txt", "Mudanças do Skopia"]) {
      expect(head, `${file}: ${mark}`).toContain(mark);
    }
  }
});
