import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdentityProvider } from "@/components/cabine-v2/identity-context";
import type { AgendaEvent } from "@/lib/agenda/types";
import { contrastRatio, resolveColor } from "@/lib/cabine-v2/contrast";
import { EXPLICIT_ACCENTS, PALETTES } from "@/lib/cabine-v2/tokens";
import { ACCENTS, SKETCH_PAPERS } from "@/lib/preferences/options";

import { SketchCompletionAlarm, SketchEventAlarm } from "./alarms";
import { SketchDigits } from "./digits";
import { SketchAttentionIcon, SketchTaskCheck } from "./panels";
import { SketchWindyBackdrop } from "./panels-media";
import {
  SketchCommandButton,
  SketchDial,
  SketchLoader,
  SketchOptions,
  SketchSessionSteps,
} from "./productivity";
import { SketchCard, SketchTag } from "./today";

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
const css = readFileSync(root("src/components/sketch/sketch.css"), "utf8");
const panelsCss = readFileSync(root("src/components/sketch/panels.css"), "utf8");
const mediaCss = readFileSync(root("src/components/sketch/panels-media.css"), "utf8");
const formsCss = readFileSync(root("src/components/sketch/forms.css"), "utf8");
const kitCss = readFileSync(root("src/components/sketchbook-ui/kit.css"), "utf8");

const withIdentity = (children: ReactNode) => (
  <IdentityProvider identity="sketch-board" theme="dark" alertSound userId="u1">
    {children}
  </IdentityProvider>
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("avisos (CA7 e CA13 da #164)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  it("o compromisso começando aparece no Toast com fita e some em 15 s", () => {
    render(withIdentity(<SketchEventAlarm events={[EVENT]} now={START} />));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Compromisso começandoReunião");
    expect(alert.querySelector("[data-slot=tape]")?.getAttribute("aria-hidden")).toBe("true");
    act(() => vi.advanceTimersByTime(14_900));
    expect(screen.queryByRole("alert")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("Reconhecer e Esc dispensam; Abrir também leva ao painel", () => {
    const onDismiss = vi.fn();
    const onOpenPanel = vi.fn();
    render(
      <SketchCompletionAlarm
        kinds={["timer"]}
        sound={false}
        onDismiss={onDismiss}
        onOpenPanel={onOpenPanel}
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Concluído" });
    expect(dialog.textContent).toBe("ConcluídoTimer concluídoAbrirReconhecer");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Reconhecer" }));
    fireEvent.click(screen.getByRole("button", { name: "Reconhecer" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onOpenPanel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(onOpenPanel).toHaveBeenCalledTimes(1);
  });
});

describe("peças do kit (CA3, CA4 e CA7 da #164)", () => {
  it("a barra mostra o que falta, fora do leitor de tela", () => {
    const { rerender } = render(<SketchDial text="12:30" fraction={0.5} label="Foco" />);
    const bar = screen.getByTestId("sketch-progress");
    const fill = bar.querySelector<HTMLElement>(":scope > span")!;
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(fill.style.width).toBe("50%");
    expect(screen.getByTestId("productivity-clock").textContent).toBe("12:30");
    rerender(<SketchDial text="00:00" fraction={0} label="Foco" />);
    expect(fill.style.width).toBe("0%");
  });

  it("os algarismos são lidos uma vez só e desenhados em células", () => {
    const { container } = render(<SketchDigits text="11:08" />);
    expect(container.textContent).toBe("11:08");
    const cells = [...container.querySelectorAll("[data-char]")];
    expect(cells.map((cell) => cell.getAttribute("data-char")).join("")).toBe("11:08");
    expect(cells[0].closest("[aria-hidden=true]")).not.toBeNull();
  });

  it("as caixas marcadas são as sessões feitas, e só a que acaba de terminar se desenha", () => {
    const { rerender } = render(<SketchSessionSteps filled={2} />);
    const steps = screen.getByTestId("sketch-sessions");
    const look = () =>
      [...steps.children].map((step) => {
        const mark = step.querySelector(".sk-check-mark");
        return mark ? (mark.getAttribute("data-draw") === "true" ? "risca" : "marcada") : "vazia";
      });
    expect(steps.getAttribute("aria-hidden")).toBe("true");
    expect(look()).toEqual(["marcada", "marcada", "vazia", "vazia"]);
    rerender(<SketchSessionSteps filled={3} />);
    expect(look()).toEqual(["marcada", "marcada", "risca", "vazia"]);
    rerender(<SketchSessionSteps filled={0} />);
    expect(look()).toEqual(["vazia", "vazia", "vazia", "vazia"]);
  });

  it("as opções são um grupo de rádios com nome", () => {
    const onSelect = vi.fn();
    render(
      <SketchOptions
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
    expect(screen.getByRole("radio", { name: "Foco" })).toHaveProperty("checked", true);
    fireEvent.click(screen.getByRole("radio", { name: "Pausa curta" }));
    expect(onSelect).toHaveBeenCalledWith("short-break");
  });

  it("o botão principal tem variante própria e responde ao toque", () => {
    const onClick = vi.fn();
    render(
      <SketchCommandButton icon="play" primary disabled={false} onClick={onClick}>
        Iniciar
      </SketchCommandButton>,
    );
    const button = screen.getByRole("button", { name: "Iniciar" });
    expect(button.getAttribute("data-variant")).toBe("primary");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("o cartão é uma região com título; as Tarefas vão na folha pautada", () => {
    render(
      <SketchCard title="Tarefas do dia" count="2 tarefas" loading cursor>
        <SketchTag tone="overdue">Atrasada</SketchTag>
      </SketchCard>,
    );
    const card = screen.getByRole("region", { name: "Tarefas do dia" });
    expect(card.getAttribute("data-variant")).toBe("notebook");
    expect(screen.getByRole("heading", { name: "Tarefas do dia", level: 3 })).toBeTruthy();
    expect(card.textContent).toBe("Tarefas do dia2 tarefasAtrasada");
    expect(screen.getByTestId("sketch-loading").children).toHaveLength(2);
  });

  it("a caixa da tarefa é vazia, riscada no Confirmar e marcada depois, fora do leitor de tela (#166)", () => {
    const { container, rerender } = render(<SketchTaskCheck phase="idle" />);
    const look = () => {
      const box = container.querySelector("[data-slot=checkbox]")!;
      expect(box.getAttribute("aria-hidden")).toBe("true");
      const draw = box.querySelector(".sk-check-mark")?.getAttribute("data-draw");
      return `${box.getAttribute("data-checked")} ${draw}`;
    };
    expect(look()).toBe("false undefined");
    for (const [phase, expected] of [
      ["armed", "true true"],
      ["pending", "true false"],
      ["done", "true false"],
    ] as const) {
      rerender(<SketchTaskCheck phase={phase} />);
      expect(look(), phase).toBe(expected);
    }
  });

  it.each([
    ["escalated", "error"],
    ["awaiting_info", "info"],
    ["done", "success"],
  ] as const)("o símbolo de %s é %s, fora do leitor de tela (#166)", (category, type) => {
    const { container } = render(<SketchAttentionIcon category={category} />);
    const avatar = container.querySelector("[data-slot=avatar]")!;
    expect(avatar.getAttribute("data-type")).toBe(type);
    expect(avatar.getAttribute("aria-hidden")).toBe("true");
    expect(container.textContent).toBe("");
  });

  it("a ampulheta do mapa só aparece carregando, fora do leitor de tela (#168)", () => {
    const { container, rerender } = render(<SketchWindyBackdrop status="loading" />);
    const hourglass = () => container.querySelector("[data-slot=spinner]");
    expect(hourglass()).not.toBeNull();
    expect(screen.getByTestId("sketch-windy").getAttribute("aria-hidden")).toBe("true");
    for (const status of ["timeout", null] as const) {
      rerender(<SketchWindyBackdrop status={status} />);
      expect(hourglass(), `${status}`).toBeNull();
    }
  });

  it("os desenhos ficam fora do leitor de tela, e o carregamento não fala inglês", () => {
    const { container } = render(<SketchLoader />);
    expect(container.textContent).toBe("");
    expect(container.querySelector("[aria-label], [role]")).toBeNull();
    for (const svg of container.querySelectorAll("svg")) {
      expect(svg.closest("[aria-hidden=true]")).not.toBeNull();
    }
  });
});

// Valor de uma variável do sketch.css no papel: o bloco do quadro vale sobre o do tema.
function variable(identity: string, theme: string, name: string) {
  const found = [`[data-identity="${identity}"].${theme}`, `[data-identity^="sketch"].${theme}`]
    .map((selector) => css.split(`${selector} {`)[1]?.split("}")[0])
    .map((body) => body?.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1])
    .find(Boolean);
  if (!found) throw new Error(`--${name} não encontrada em ${identity}/${theme}`);
  return found;
}

describe("contraste das cores próprias (CA2 e CA14 da #164)", () => {
  it.each(SKETCH_PAPERS)("$label: texto em cada papel de fundo", ({ identity, theme }) => {
    const palette = PALETTES[identity][theme];
    const color = (value: string) => resolveColor(value);
    const surface = color(palette.surface);
    const pairs: [string, string, ReturnType<typeof resolveColor>][] = [
      ["normal no adesivo", palette.foreground, color(variable(identity, theme, "sk-sticky"))],
      ["secundário no adesivo", palette.muted, color(variable(identity, theme, "sk-sticky"))],
      ["perigo na etiqueta", palette.danger, color(variable(identity, theme, "sk-danger-fill"))],
      ["normal no controle", palette.foreground, color(palette.control)],
      ["secundário no controle", palette.muted, color(palette.control)],
    ];
    const accents = [
      ["identity", palette.accent],
      ...ACCENTS.map(({ code }) => [code, EXPLICIT_ACCENTS[theme][code].accent]),
    ];
    expect(css).toContain("color-mix(in srgb, var(--v2-accent) 24%, var(--v2-surface))");
    for (const [code, value] of accents) {
      const accent = color(value);
      const mix = (channel: "r" | "g" | "b") => accent[channel] * 0.24 + surface[channel] * 0.76;
      const selected = { ...accent, r: mix("r"), g: mix("g"), b: mix("b") };
      pairs.push([`normal no selecionado ${code}`, palette.foreground, selected]);
      for (const near of ["canvas", "atmosphere", "surface"] as const) {
        expect(
          contrastRatio(accent, color(palette[near])),
          `foco ${code} em ${near}`,
        ).toBeGreaterThan(3);
      }
    }
    for (const [name, text, background] of pairs) {
      expect(contrastRatio(color(text), background), name).toBeGreaterThanOrEqual(4.5);
    }
    for (const tone of ["sk-ok", "sk-warn"]) {
      const dot = color(variable(identity, theme, tone));
      expect(contrastRatio(dot, color(palette.canvas)), tone).toBeGreaterThanOrEqual(3);
      // O símbolo das concluídas na Central de Atenção (#166).
      expect(contrastRatio(dot, color(palette.control)), tone).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("Configurações, login e diálogos (CA5 da #170)", () => {
  it.each(SKETCH_PAPERS)(
    "$label: texto e campo legíveis, com as cores da paleta no desenho do campo",
    ({ identity, theme }) => {
      const { foreground, muted, danger, border, canvas, surface, control } =
        PALETTES[identity][theme];
      const sticky = variable(identity, theme, "sk-sticky");
      for (const background of [canvas, surface, control, sticky]) {
        for (const text of [foreground, muted, danger]) {
          expect(
            contrastRatio(resolveColor(text), resolveColor(background)),
            `${text} em ${background}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
      for (const ink of [border, danger]) {
        for (const background of [surface, control, sticky]) {
          expect(
            contrastRatio(resolveColor(ink), resolveColor(background)),
            `contorno ${ink} em ${background}`,
          ).toBeGreaterThanOrEqual(3);
        }
      }
      const selector =
        identity === "sketch-board"
          ? 'html[data-identity="sketch-board"].dark {'
          : `html[data-identity^="sketch"].${theme} {`;
      const block = formsCss.split(selector)[1].split("\n}")[0];
      const drawing = (name: string) => block.match(new RegExp(`--${name}: ([^\\n]+)`))![1];
      expect(drawing("sk-field")).toContain(`fill='${control}'`);
      expect(drawing("sk-field")).toContain(`stroke='${border}'`);
      expect(drawing("sk-field-invalid")).toContain(`fill='${control}'`);
      expect(drawing("sk-field-invalid")).toContain(`stroke='${danger}'`);
    },
  );
});

it("nada usa filtro nem desfoque (CA9 da #164)", () => {
  for (const sheet of [css, panelsCss, mediaCss, formsCss, kitCss]) {
    expect(sheet.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/filter/);
  }
});

it("cada arquivo do kit cita a origem, o commit e a licença (CA15 da #164)", () => {
  const dir = root("src/components/sketchbook-ui");
  for (const file of readdirSync(dir)) {
    const source = readFileSync(resolve(dir, file), "utf8");
    if (file === "LICENSE.txt") {
      expect(source).toContain("Copyright (c) 2026 sketchbook-ui");
      continue;
    }
    const start = source.slice(0, 700);
    for (const mark of ["1377765", "sob a MIT", "LICENSE.txt", "Mudanças do Skopia"]) {
      expect(start.replace(/\n(\/\/)?\s*/g, " "), `${file}: ${mark}`).toContain(mark);
    }
  }
});
