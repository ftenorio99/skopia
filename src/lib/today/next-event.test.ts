import { describe, expect, it } from "vitest";

import type { AgendaEvent } from "@/lib/agenda/types";

import { formatEventStatus, nextEvent } from "./next-event";

function makeEvent(id: string, fields: Partial<AgendaEvent> = {}): AgendaEvent {
  return {
    id,
    title: id,
    allDay: false,
    startDate: "2026-01-15",
    startTime: "10:00",
    endDate: "2026-01-15",
    endTime: "11:00",
    ...fields,
  };
}

describe("nextEvent", () => {
  it("escolhe o evento de hoje com menor início e ignora eventos de ontem e amanhã (CA1)", () => {
    const now = new Date("2026-01-15T10:30:00-03:00");
    const events = [
      makeEvent("ontem", { startDate: "2026-01-14", endDate: "2026-01-14", startTime: "09:00" }),
      makeEvent("amanha", { startDate: "2026-01-16", endDate: "2026-01-16", startTime: "08:00" }),
      makeEvent("tarde", { startTime: "14:00", endTime: "15:00" }),
      makeEvent("cedo", { startTime: "11:00", endTime: "12:00" }),
    ];

    const result = nextEvent(events, now);
    expect(result).toEqual({
      kind: "event",
      event: events[3],
      status: "upcoming",
      minutesUntil: 30,
    });
  });

  it("desempata eventos de mesmo início por título em pt-BR e depois por id (CA1)", () => {
    const now = new Date("2026-01-15T09:00:00-03:00");
    const b = makeEvent("a1", { title: "Reunião B", startTime: "10:00", endTime: "11:00" });
    const a2 = makeEvent("id-2", { title: "Áudio", startTime: "10:00", endTime: "11:00" });
    const a1 = makeEvent("id-1", { title: "Áudio", startTime: "10:00", endTime: "11:00" });

    expect(nextEvent([b, a2], now)).toMatchObject({ kind: "event", event: a2 });
    expect(nextEvent([a2, a1], now)).toMatchObject({ kind: "event", event: a1 });
  });

  it("nunca mostra eventos de ontem ou amanhã mesmo sem evento hoje (CA1)", () => {
    const now = new Date("2026-01-15T10:30:00-03:00");
    const events = [
      makeEvent("ontem", { startDate: "2026-01-14", endDate: "2026-01-14" }),
      makeEvent("amanha", { startDate: "2026-01-16", endDate: "2026-01-16" }),
    ];

    expect(nextEvent(events, now)).toEqual({ kind: "empty", reason: "no-events" });
  });

  it("respeita o limite exato do fim: 10:00–10:30 aparece às 10:29 e sai às 10:30; sem endTime sai no início (CA2)", () => {
    const timed = makeEvent("timed", { startTime: "10:00", endTime: "10:30" });
    expect(nextEvent([timed], new Date("2026-01-15T10:29:59-03:00"))).toMatchObject({
      kind: "event",
      event: timed,
      status: "ongoing",
    });
    expect(nextEvent([timed], new Date("2026-01-15T10:30:00-03:00"))).toEqual({
      kind: "empty",
      reason: "ended",
    });

    const instant = makeEvent("instant", { startTime: "10:30", endTime: null });
    expect(nextEvent([instant], new Date("2026-01-15T10:29:00-03:00"))).toMatchObject({
      kind: "event",
      event: instant,
      status: "upcoming",
      minutesUntil: 1,
    });
    expect(nextEvent([instant], new Date("2026-01-15T10:30:00-03:00"))).toEqual({
      kind: "empty",
      reason: "ended",
    });
  });

  it("formata a situação nos limites exatos de início às 10:30 (CA3)", () => {
    const now = new Date("2026-01-15T10:30:45-03:00");
    const cases: Array<[string, string, string]> = [
      ["10:30", "11:00", "Em andamento"],
      ["10:31", "11:00", "Em 1 min"],
      ["11:29", "12:00", "Em 59 min"],
      ["11:30", "12:00", "Em 1h00"],
      ["12:35", "13:00", "Em 2h05"],
    ];

    for (const [startTime, endTime, expected] of cases) {
      const result = nextEvent([makeEvent(startTime, { startTime, endTime })], now);
      expect(formatEventStatus(result)).toBe(expected);
    }
  });

  it("cai para dia inteiro ou sem startTime quando não há evento com horário pendente, inclusive vários dias (CA4)", () => {
    const now = new Date("2026-01-15T10:30:00-03:00");
    const ended = makeEvent("ended", { startTime: "08:00", endTime: "09:00" });
    const allDay = makeEvent("all-day", {
      title: "Feriado",
      allDay: true,
      startTime: null,
      endTime: null,
      startDate: "2026-01-14",
      endDate: "2026-01-16",
    });

    const res1 = nextEvent([ended, allDay], now);
    expect(res1).toEqual({
      kind: "event",
      event: allDay,
      status: "all-day",
      minutesUntil: null,
    });
    expect(formatEventStatus(res1)).toBeNull();

    const noStartTime = makeEvent("no-start", {
      title: "Sem hora",
      allDay: false,
      startTime: null,
      endTime: null,
    });
    const res2 = nextEvent([ended, noStartTime], now);
    expect(res2).toEqual({
      kind: "event",
      event: noStartTime,
      status: "all-day",
      minutesUntil: null,
    });
    expect(formatEventStatus(res2)).toBeNull();
  });

  it("retorna no-events quando vazio e ended quando todos com horário terminaram (CA5)", () => {
    const now = new Date("2026-01-15T10:30:00-03:00");
    expect(nextEvent([], now)).toEqual({ kind: "empty", reason: "no-events" });
    expect(nextEvent([makeEvent("done", { startTime: "08:00", endTime: "09:00" })], now)).toEqual({
      kind: "empty",
      reason: "ended",
    });
  });

  it("usa o fuso America/Sao_Paulo para definir hoje e agora, independente do fuso do ambiente", () => {
    // 2026-01-16T01:30:00Z é 2026-01-15T22:30:00-03:00 em São Paulo.
    const now = new Date("2026-01-16T01:30:00Z");
    const todaySp = makeEvent("sp", {
      startDate: "2026-01-15",
      endDate: "2026-01-15",
      startTime: "23:00",
      endTime: "23:30",
    });
    const utcDay = makeEvent("utc", {
      startDate: "2026-01-16",
      endDate: "2026-01-16",
      startTime: "08:00",
      endTime: "09:00",
    });

    const result = nextEvent([utcDay, todaySp], now);
    expect(result).toEqual({
      kind: "event",
      event: todaySp,
      status: "upcoming",
      minutesUntil: 30,
    });
  });
});
