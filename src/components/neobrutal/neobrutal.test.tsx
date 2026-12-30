import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdentityProvider } from "@/components/cabine-v2/identity-context";
import type { AgendaEvent } from "@/lib/agenda/types";
import { contrastRatio, resolveColor } from "@/lib/cabine-v2/contrast";
import { PALETTES } from "@/lib/cabine-v2/tokens";
import { ACCENTS, THEMES } from "@/lib/preferences/options";
import type { WeatherDay } from "@/lib/weather/types";

import { COMPLETION_SPIN_MS, NeobrutalCompletionAlarm, NeobrutalEventAlarm } from "./alarms";
import { NeobrutalDigits } from "./digits";
import { NeobrutalForecastChart, NeobrutalWindyBackdrop } from "./panels-media";
import { NeobrutalAttentionIcon, NeobrutalTaskCheck } from "./panels";
import {
  NeobrutalCommandButton,
  NeobrutalDial,
  NeobrutalOptions,
  NeobrutalProductivityLayout,
  NeobrutalSessionSteps,
} from "./productivity";
import { NeobrutalCard, NeobrutalTag } from "./today";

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
const css = readFileSync(root("src/components/neobrutal/neobrutal.css"), "utf8");
const formsCss = readFileSync(root("src/components/neobrutal/forms.css"), "utf8");

const withIdentity = (children: ReactNode) => (
  <IdentityProvider identity="neobrutal" theme="dark" alertSound userId="u1">
    {children}
  </IdentityProvider>
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("avisos (CA7 e CA13 da #154)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  it("o compromisso acende no minuto do início, com o nome parado e a faixa correndo, e apaga em 15 s", () => {
    render(withIdentity(<NeobrutalEventAlarm events={[EVENT]} now={START} />));
    const alert = screen.getByRole("alert");
    expect([...alert.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      "Compromisso começando",
      "Reunião",
    ]);
    const marquee = screen.getByTestId("neobrutal-marquee");
    expect(marquee.getAttribute("aria-hidden")).toBe("true");
    // Duas metades iguais: a volta não tem emenda.
    const [first, second] = marquee.firstElementChild!.children;
    expect(first.textContent).toMatch(/^(Reunião)+$/);
    expect(second.textContent).toBe(first.textContent);
    act(() => vi.advanceTimersByTime(14_900));
    expect(screen.queryByRole("alert")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a estrela da conclusão gira por 30 s e depois o aviso fica na tela, parado", () => {
    render(<NeobrutalCompletionAlarm kinds={["pomodoro"]} sound={false} onDismiss={() => {}} />);
    const dialog = screen.getByRole("alertdialog", { name: "Concluído" });
    expect(dialog.textContent).toContain("Pomodoro concluído");
    const star = dialog.querySelector("svg")!;
    expect(star.getAttribute("aria-hidden")).toBe("true");
    expect(star.getAttribute("class")).toContain("neobrutal-spin");
    act(() => vi.advanceTimersByTime(COMPLETION_SPIN_MS));
    expect(star.getAttribute("class")).not.toContain("neobrutal-spin");
    expect(dialog.isConnected).toBe(true);
  });

  it("Reconhecer e Esc dispensam; Abrir também leva ao painel", () => {
    const onDismiss = vi.fn();
    const onOpenPanel = vi.fn();
    render(
      <NeobrutalCompletionAlarm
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

describe("peças do kit (CA3 e CA4 da #154)", () => {
  it("a barra mostra o que falta, fora do leitor de tela", () => {
    const { rerender } = render(<NeobrutalDial text="12:30" fraction={0.5} label="Foco" />);
    const bar = screen.getByTestId("neobrutal-progress");
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    const fill = bar.firstElementChild as HTMLElement;
    expect(fill.style.width).toBe("50%");
    expect(screen.getByTestId("productivity-clock").textContent).toBe("12:30");
    rerender(<NeobrutalDial text="00:00" fraction={0} label="Foco" />);
    expect(fill.style.width).toBe("0%");
    expect(fill.getAttribute("data-edge")).toBe("false");
  });

  it("os algarismos são lidos uma vez só e desenhados em células", () => {
    const { container } = render(<NeobrutalDigits text="11:08" />);
    expect(container.textContent).toBe("11:08");
    const cells = [...container.querySelectorAll("[data-char]")];
    expect(cells.map((cell) => cell.getAttribute("data-char")).join("")).toBe("11:08");
    expect(cells[0].closest("[aria-hidden=true]")).not.toBeNull();
  });

  it("as estrelas cheias são as sessões feitas, só como desenho", () => {
    render(<NeobrutalSessionSteps filled={2} />);
    const stars = screen.getByTestId("neobrutal-stars");
    expect(stars.getAttribute("aria-hidden")).toBe("true");
    expect([...stars.children].map((star) => star.getAttribute("data-filled"))).toEqual([
      "true",
      "true",
      "false",
      "false",
    ]);
  });

  it("as opções são um grupo de rádios com nome", () => {
    const onSelect = vi.fn();
    render(
      <NeobrutalOptions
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
      <NeobrutalProductivityLayout
        tab="pomodoro"
        onTabChange={() => {}}
        tabs={[
          { id: "pomodoro", label: "Pomodoro", suffix: null },
          { id: "timer", label: "Timer", suffix: null },
        ]}
        footer={null}
      >
        conteúdo
      </NeobrutalProductivityLayout>,
    );
    fireEvent.keyDown(screen.getByRole("tab", { name: "Pomodoro" }), { key: "ArrowRight" });
    expect(onWindowKey).not.toHaveBeenCalled();
    window.removeEventListener("keydown", onWindowKey);
  });

  it("o botão é nativo, com a variante do kit", () => {
    const onClick = vi.fn();
    render(
      <NeobrutalCommandButton icon="play" primary disabled={false} onClick={onClick}>
        Iniciar
      </NeobrutalCommandButton>,
    );
    const button = screen.getByRole("button", { name: "Iniciar" });
    expect(button.getAttribute("data-variant")).toBe("default");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("o cartão é uma região com título e mostra o carregamento", () => {
    render(
      <NeobrutalCard title="Tarefas do dia" count="2 tarefas" loading>
        <NeobrutalTag tone="overdue">Atrasada</NeobrutalTag>
      </NeobrutalCard>,
    );
    const card = screen.getByRole("region", { name: "Tarefas do dia" });
    expect(screen.getByRole("heading", { name: "Tarefas do dia", level: 3 })).toBeTruthy();
    expect(card.textContent).toBe("Tarefas do dia2 tarefasAtrasada");
    expect(screen.getByTestId("neobrutal-loading").children).toHaveLength(2);
  });
});

const variable = (selector: string, name: string) =>
  css
    .split(`${selector} {`)[1]
    .split("}")[0]
    .match(new RegExp(`--${name}:\\s*([^;]+);`))![1];
const IDENTITY = '[data-identity="neobrutal"]';

describe("cores vivas do kit (CA2 e CA9 da #154)", () => {
  const ink = resolveColor(variable(IDENTITY, "main-foreground"));
  const accents = ACCENTS.map(({ code }) => [
    code,
    variable(`${IDENTITY}[data-accent-choice="${code}"]`, "main"),
  ]);
  const fills = [
    ...["main", "fill-ok", "fill-warn", "fill-danger"].map((name) => [
      name,
      variable(IDENTITY, name),
    ]),
    ...accents,
  ];

  it.each(fills)("%s: o texto preto em cima tem 4,5:1", (_, fill) => {
    expect(contrastRatio(ink, resolveColor(fill))).toBeGreaterThanOrEqual(4.5);
  });

  it("cada cor de ação tem um tom próprio", () => {
    expect(new Set(accents.map(([, fill]) => fill)).size).toBe(ACCENTS.length);
  });

  it.each(THEMES.map(({ code }) => code))(
    "no tema %s, o anel de foco tem 3:1 contra o fundo, o cartão e o contorno preto (CA14)",
    (theme) => {
      const { accent, canvas, atmosphere, surface, border } = PALETTES.neobrutal[theme];
      for (const near of [canvas, atmosphere, surface, border]) {
        expect(
          contrastRatio(resolveColor(accent), resolveColor(near)),
          near,
        ).toBeGreaterThanOrEqual(3);
      }
    },
  );
});

it("cada arquivo do kit cita a origem, o commit e a licença (CA15 da #154)", () => {
  const dir = root("src/components/neobrutalism");
  for (const file of readdirSync(dir)) {
    const source = readFileSync(resolve(dir, file), "utf8");
    if (file === "LICENSE.txt") {
      expect(source).toContain("Copyright (c) 2023 Samuel Breznjak");
      continue;
    }
    const start = source.slice(0, 700);
    for (const mark of ["d9bc689", "sob a MIT", "LICENSE.txt", "Mudanças do Skopia"]) {
      expect(start, `${file}: ${mark}`).toContain(mark);
    }
  }
});

describe("Tarefas e Central de Atenção (CA1 e CA2 da #156)", () => {
  it("a caixa é decorativa, vazia ou marcada", () => {
    const { rerender } = render(<NeobrutalTaskCheck phase="idle" />);
    const check = () => screen.getByTestId("neobrutal-check");
    expect(check().getAttribute("data-state")).toBe("unchecked");
    expect(check().getAttribute("aria-hidden")).toBe("true");
    for (const phase of ["armed", "pending", "done"] as const) {
      rerender(<NeobrutalTaskCheck phase={phase} />);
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
      const { container } = render(<NeobrutalAttentionIcon category={category} />);
      const icon = container.querySelector("[data-slot=item-media]")!;
      expect(icon.getAttribute("data-type"), category).toBe(type);
      expect(icon.getAttribute("aria-hidden")).toBe("true");
      cleanup();
    }
  });
});

describe("Clima e Mapa Windy (CA1 e CA2 da #158)", () => {
  const day = (min: number | null, max: number | null) =>
    ({ date: "2026-01-15", condition: "clear", min, max }) as WeatherDay;
  const heights = () =>
    [...screen.getByTestId("neobrutal-forecast").children].map((bar) => [
      (bar as HTMLElement).style.height,
      bar.hasAttribute("data-max"),
    ]);

  it("as barras vão da menor mínima à maior máxima, também abaixo de zero", () => {
    render(<NeobrutalForecastChart days={[day(-10, 0), day(-5, 10), day(-10, -10)]} />);
    expect(heights()).toEqual([
      ["50%", false],
      ["100%", true],
      ["16%", false],
    ]);
    expect(screen.getByTestId("neobrutal-forecast").getAttribute("aria-hidden")).toBe("true");
  });

  it("dia sem máxima fica fora, e com menos de duas barras não há gráfico", () => {
    render(<NeobrutalForecastChart days={[day(1, 5), day(1, null), day(null, 5)]} />);
    expect(heights()).toHaveLength(2);
    cleanup();
    render(<NeobrutalForecastChart days={[day(1, 5), day(1, null)]} />);
    expect(screen.queryByTestId("neobrutal-forecast")).toBeNull();
  });

  it("o Skeleton só aparece carregando", () => {
    const { container, rerender } = render(<NeobrutalWindyBackdrop status="loading" />);
    const skeleton = () => container.querySelector("[data-slot=skeleton]");
    expect(skeleton()).not.toBeNull();
    for (const status of ["timeout", null] as const) {
      rerender(<NeobrutalWindyBackdrop status={status} />);
      expect(skeleton(), `${status}`).toBeNull();
    }
  });
});

describe("Configurações, login e diálogos (CA5 da #160)", () => {
  it.each(THEMES.map(({ code }) => code))(
    "no tema %s, o texto tem 4,5:1 nos blocos, nos campos e no diálogo",
    (theme) => {
      const { foreground, muted, danger, canvas, surface, control, ...rest } =
        PALETTES.neobrutal[theme];
      for (const background of [canvas, surface, control, rest["surface-raised"]]) {
        for (const color of [foreground, muted, danger]) {
          expect(
            contrastRatio(resolveColor(color), resolveColor(background)),
            `${color} em ${background}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it("o fundo do diálogo é o `--overlay` do kit, por extenso", () => {
    const veil = formsCss.match(/dialog::backdrop \{\s*background: ([^;]+);/)![1];
    expect(veil).toBe(variable(IDENTITY, "overlay"));
  });
});
