import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { SourceSnapshot, SourceState } from "@/lib/runtime/runtime";

import { SourceStatus } from "./source-status";

const NOW = 10_000_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function snapshot(state: SourceState, age = 0): SourceSnapshot<unknown> {
  return { state, data: 1, fetchedAt: NOW - age, error: undefined };
}

it.each<[SourceState, string, string]>([
  ["loading", "Carregando…", "text-muted-foreground"],
  ["ready", "Atualizado agora", "text-muted-foreground"],
  ["stale", "Desatualizado", "text-muted-foreground"],
  ["error", "Erro ao atualizar", "text-destructive"],
  ["paused", "Pausado", "text-muted-foreground"],
  ["unauthorized", "Sem autorização", "text-muted-foreground"],
])("estado %s: mostra %s", (state, text, color) => {
  render(<SourceStatus snapshot={snapshot(state)} />);

  const status = screen.getByRole("status");
  expect(status.textContent).toBe(text);
  expect(status.classList.contains(color)).toBe(true);
  expect(status.classList.contains("text-xs")).toBe(true);
  expect(status.classList.contains("text-destructive")).toBe(state === "error");
});

it.each<[SourceState, string]>([
  ["loading", "text-v2-muted"],
  ["ready", "text-v2-muted"],
  ["stale", "text-v2-muted"],
  ["error", "text-v2-danger"],
  ["paused", "text-v2-muted"],
  ["unauthorized", "text-v2-muted"],
])(
  'com palette="v2", estado %s usa %s e nenhuma cor do Cabine atual (CA7 da SPEC-65)',
  (state, color) => {
    render(<SourceStatus snapshot={snapshot(state)} palette="v2" />);

    const status = screen.getByRole("status");
    expect(status.classList.contains(color)).toBe(true);
    expect(status.classList.contains("text-muted-foreground")).toBe(false);
    expect(status.classList.contains("text-destructive")).toBe(false);
  },
);

it('com palette="v1" explícita, as classes são as mesmas do padrão (CA7 da SPEC-65)', () => {
  render(<SourceStatus snapshot={snapshot("error")} palette="v1" />);

  expect(screen.getByRole("status").classList.contains("text-destructive")).toBe(true);
});

it.each([
  [59_000, "Atualizado agora"],
  [60_000, "Atualizado há 1 min"],
  [119_999, "Atualizado há 1 min"],
  [59 * 60_000 + 59_000, "Atualizado há 59 min"],
  [60 * 60_000, "Atualizado há 1 h"],
  [150 * 60_000, "Atualizado há 2 h"],
])("idade de %i ms: %s", (age, text) => {
  render(<SourceStatus snapshot={snapshot("ready", age)} />);

  expect(screen.getByRole("status").textContent).toBe(text);
});

it("o texto relativo avança com o relógio, sem novo retrato", () => {
  render(<SourceStatus snapshot={snapshot("ready", 30_000)} />);
  expect(screen.getByRole("status").textContent).toBe("Atualizado agora");

  act(() => vi.advanceTimersByTime(30_000));

  expect(screen.getByRole("status").textContent).toBe("Atualizado há 1 min");
});

it("recalcula quando o retrato muda", () => {
  const view = render(<SourceStatus snapshot={snapshot("ready", 120_000)} />);

  view.rerender(<SourceStatus snapshot={snapshot("ready")} />);

  expect(screen.getByRole("status").textContent).toBe("Atualizado agora");
});
