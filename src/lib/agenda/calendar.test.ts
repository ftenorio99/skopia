import { describe, expect, it } from "vitest";

import {
  currentMonthInSaoPaulo,
  daysWithEvents,
  eventsForDay,
  formatDayHeader,
  formatEventTime,
  formatMonthTitle,
  formatWeekdayLong,
  monthGrid,
  monthRange,
  paginateDayEvents,
  shiftMonth,
  WEEKDAY_HEADERS,
} from "./calendar";
import type { AgendaEvent } from "./types";

function makeEvent(id: string, overrides: Partial<AgendaEvent> = {}): AgendaEvent {
  return {
    id,
    title: id,
    allDay: false,
    startDate: "2026-11-10",
    startTime: "09:00",
    endDate: "2026-11-10",
    endTime: "10:00",
    ...overrides,
  };
}

describe("calendar", () => {
  it("calcula o intervalo do mês incluindo fevereiro bissexto", () => {
    expect(monthRange("2026-11")).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(monthRange("2024-02")).toEqual({ start: "2024-02-01", end: "2024-02-29" });
    expect(monthRange("2025-02")).toEqual({ start: "2025-02-01", end: "2025-02-28" });
  });

  it("desloca meses cruzando virada de ano", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-11", 0)).toBe("2026-11");
  });

  it("calcula o mês atual em America/Sao_Paulo perto da meia-noite UTC", () => {
    // 2026-12-01T01:30:00Z é 2026-11-30T22:30:00-03:00 em São Paulo.
    expect(currentMonthInSaoPaulo(new Date("2026-12-01T01:30:00Z"))).toBe("2026-11");
  });

  it("gera grade mensal correta para meses de 5 e 6 semanas e fevereiro bissexto (CA5)", () => {
    // Novembro 2026: dia 1 é domingo, 30 dias -> 5 semanas.
    const nov = monthGrid("2026-11");
    expect(nov).toHaveLength(5);
    expect(nov[0][0]).toEqual({ date: "2026-11-01", day: 1 });
    expect(nov[4][1]).toEqual({ date: "2026-11-30", day: 30 });
    expect(nov[4][2]).toBeNull();

    // Agosto 2026: dia 1 é sábado, 31 dias -> 6 semanas.
    const aug = monthGrid("2026-08");
    expect(aug).toHaveLength(6);
    expect(aug[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(aug[0][6]).toEqual({ date: "2026-08-01", day: 1 });
    expect(aug[5][1]).toEqual({ date: "2026-08-31", day: 31 });

    // Fevereiro 2024 (bissexto): dia 1 é quinta, 29 dias -> 5 semanas.
    const feb24 = monthGrid("2024-02");
    expect(feb24).toHaveLength(5);
    expect(feb24[0][4]).toEqual({ date: "2024-02-01", day: 1 });
    expect(feb24[4][4]).toEqual({ date: "2024-02-29", day: 29 });
  });

  it("marca dias de eventos de 1 dia, multi-dia e trata endDate < startDate (CA5)", () => {
    const events = [
      makeEvent("single", { startDate: "2026-11-05", endDate: "2026-11-05" }),
      makeEvent("multi", { startDate: "2026-10-30", endDate: "2026-11-03" }),
      makeEvent("inverted", { startDate: "2026-11-20", endDate: "2026-11-18" }),
      makeEvent("outside", { startDate: "2026-12-01", endDate: "2026-12-02" }),
    ];

    const marked = daysWithEvents(events, "2026-11");
    expect([...marked].sort()).toEqual([
      "2026-11-01",
      "2026-11-02",
      "2026-11-03",
      "2026-11-05",
      "2026-11-20",
    ]);

    expect(eventsForDay(events, "2026-11-02").map((e) => e.id)).toEqual(["multi"]);
    expect(eventsForDay(events, "2026-11-20").map((e) => e.id)).toEqual(["inverted"]);
    expect(eventsForDay(events, "2026-11-19")).toEqual([]);
  });

  it("ordena eventos do dia: allDay primeiro (por título), depois startTime crescente e null por último (CA6)", () => {
    const events = [
      makeEvent("e-null", { title: "Sem hora", startTime: null, endTime: null }),
      makeEvent("e-14", { title: "Reunião", startTime: "14:00", endTime: "15:00" }),
      makeEvent("e-09-b", { title: "Café", startTime: "09:00", endTime: "09:30" }),
      makeEvent("e-09-a", { title: "Alinhamento", startTime: "09:00", endTime: "09:30" }),
      makeEvent("all-b", { title: "Feriado", allDay: true, startTime: null, endTime: null }),
      makeEvent("all-a", { title: "Aniversário", allDay: true, startTime: null, endTime: null }),
    ];

    expect(eventsForDay(events, "2026-11-10").map((e) => e.id)).toEqual([
      "all-a",
      "all-b",
      "e-09-a",
      "e-09-b",
      "e-14",
      "e-null",
    ]);
  });

  it("pagina eventos do dia com 4 itens por página (CA6)", () => {
    const items = [1, 2, 3, 4, 5, 6];
    expect(paginateDayEvents(items, 1)).toEqual({ items: [1, 2, 3, 4], page: 1, pageCount: 2 });
    expect(paginateDayEvents(items, 2)).toEqual({ items: [5, 6], page: 2, pageCount: 2 });
    expect(paginateDayEvents(items, 99)).toEqual({ items: [5, 6], page: 2, pageCount: 2 });
    expect(paginateDayEvents([], 1)).toEqual({ items: [], page: 1, pageCount: 1 });
  });

  it("formata títulos de mês, dia e horário", () => {
    expect(formatMonthTitle("2026-11")).toBe("Novembro 2026");
    expect(formatDayHeader("2026-11-26", "2026-11-26")).toBe("Hoje · 26/11");
    expect(formatDayHeader("2026-11-28", "2026-11-26")).toBe("Sáb · 28/11");
    expect(formatEventTime({ allDay: true, startTime: null, endTime: null })).toBe("Dia inteiro");
    expect(formatEventTime({ allDay: false, startTime: "09:00", endTime: "10:30" })).toBe(
      "09:00–10:30",
    );
    expect(formatEventTime({ allDay: false, startTime: "14:00", endTime: null })).toBe("14:00");
    expect(formatEventTime({ allDay: false, startTime: null, endTime: null })).toBe("—");
  });

  it("gera meses de 4, 5 e 6 semanas com o dia 1 na coluna certa (CA2 da SPEC-69)", () => {
    // Fevereiro 2026: começa no domingo e tem 28 dias -> exatamente 4 semanas.
    const feb = monthGrid("2026-02");
    expect(feb).toHaveLength(4);
    expect(feb[0][0]).toEqual({ date: "2026-02-01", day: 1 });
    expect(feb[3][6]).toEqual({ date: "2026-02-28", day: 28 });
    expect(feb.flat().every((cell) => cell !== null)).toBe(true);

    // Novembro 2026: começa no domingo, 30 dias -> 5 semanas, sobrando 5 células vazias.
    const nov = monthGrid("2026-11");
    expect(nov).toHaveLength(5);
    expect(nov.flat().filter((cell) => cell === null)).toHaveLength(5);

    // Agosto 2026: começa no sábado, 31 dias -> 6 semanas; o 31 cai na segunda da 6ª linha.
    const aug = monthGrid("2026-08");
    expect(aug).toHaveLength(6);
    expect(aug[0].findIndex((cell) => cell?.day === 1)).toBe(6);
    expect(aug[5].findIndex((cell) => cell?.day === 31)).toBe(1);
    expect(aug.flat().filter(Boolean)).toHaveLength(31);
  });

  it("dá o dia da semana por extenso e o cabeçalho da grade (CA6 da SPEC-69)", () => {
    // 2026-08-02 é domingo.
    expect(
      ["02", "03", "04", "05", "06", "07", "08"].map((day) => formatWeekdayLong(`2026-08-${day}`)),
    ).toEqual(["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]);
    expect(formatWeekdayLong("2026-02-30")).toBe("");
    expect(formatWeekdayLong("x")).toBe("");
    expect(WEEKDAY_HEADERS.map((weekday) => weekday.short)).toEqual([
      "DOM",
      "SEG",
      "TER",
      "QUA",
      "QUI",
      "SEX",
      "SÁB",
    ]);
  });
});
