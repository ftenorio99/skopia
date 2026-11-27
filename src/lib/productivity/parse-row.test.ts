import { describe, expect, it } from "vitest";

import { parsePomodoroRow, parseTimerRow, type ProductivityRow } from "./parse-row";
import { DEFAULT_POMODORO_STATE, DEFAULT_TIMER_STATE, MINUTE_MS } from "./state";

const ENDS_AT = new Date("2026-11-27T12:00:00Z");

function row(fields: Partial<ProductivityRow> = {}): ProductivityRow {
  return {
    mode: "focus",
    status: "idle",
    durationMs: 25 * MINUTE_MS,
    endsAt: null,
    remainingMs: null,
    completedFocus: 0,
    ...fields,
  };
}

describe("linha do pomodoro", () => {
  it("sem linha vale o idle padrão", () => {
    expect(parsePomodoroRow(undefined)).toBe(DEFAULT_POMODORO_STATE);
  });

  it("lê uma linha válida de cada status", () => {
    expect(
      parsePomodoroRow(row({ status: "running", endsAt: ENDS_AT, completedFocus: 3 })),
    ).toEqual({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MINUTE_MS,
      endsAt: ENDS_AT.getTime(),
      remainingMs: null,
      completedFocus: 3,
    });
    expect(
      parsePomodoroRow(row({ mode: "long-break", status: "paused", remainingMs: 480_000 })),
    ).toMatchObject({ mode: "long-break", status: "paused", remainingMs: 480_000, endsAt: null });
    expect(parsePomodoroRow(row({ status: "completed", endsAt: ENDS_AT }))).toMatchObject({
      status: "completed",
      endsAt: null,
    });
  });

  it.each([
    ["status xyz", { status: "xyz" }],
    ["running sem endsAt", { status: "running", endsAt: null }],
    ["running com data inválida", { status: "running", endsAt: new Date("x") }],
    ["paused sem restante", { status: "paused", remainingMs: null }],
    ["paused com restante 0", { status: "paused", remainingMs: 0 }],
    ["mode desconhecido", { mode: "nap" }],
    ["mode nulo", { mode: null }],
    ["duração 0", { durationMs: 0 }],
    ["duração acima de 180 min", { durationMs: 181 * MINUTE_MS }],
    ["contador negativo", { completedFocus: -1 }],
  ] as const)("%s vale o idle padrão (CA10)", (_name, fields) => {
    expect(parsePomodoroRow(row(fields as Partial<ProductivityRow>))).toBe(DEFAULT_POMODORO_STATE);
  });
});

describe("linha do timer", () => {
  const timerRow = (fields: Partial<ProductivityRow> = {}) =>
    row({ mode: null, durationMs: 10 * MINUTE_MS, ...fields });

  it("sem linha vale o idle de 5 min", () => {
    expect(parseTimerRow(undefined)).toBe(DEFAULT_TIMER_STATE);
  });

  it("lê uma linha válida", () => {
    expect(parseTimerRow(timerRow({ status: "running", endsAt: ENDS_AT }))).toEqual({
      kind: "timer",
      status: "running",
      durationMs: 10 * MINUTE_MS,
      endsAt: ENDS_AT.getTime(),
      remainingMs: null,
    });
  });

  it.each([
    ["status xyz", { status: "xyz" }],
    ["running sem endsAt", { status: "running" }],
    ["duração 7 min", { durationMs: 7 * MINUTE_MS }],
    ["mode preenchido", { mode: "focus" }],
  ] as const)("%s vale o idle padrão (CA10)", (_name, fields) => {
    expect(parseTimerRow(timerRow(fields as Partial<ProductivityRow>))).toBe(DEFAULT_TIMER_STATE);
  });
});
