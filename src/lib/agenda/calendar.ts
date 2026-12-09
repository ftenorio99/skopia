import type { AgendaEvent } from "./types";

export const TIME_ZONE = "America/Sao_Paulo";
export const PAGE_SIZE = 4;

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAY_LONG = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

// Cabeçalho da grade (SPEC-69): três letras visíveis e o nome inteiro para leitores de tela.
export const WEEKDAY_HEADERS = [
  { short: "DOM", long: "domingo" },
  { short: "SEG", long: "segunda-feira" },
  { short: "TER", long: "terça-feira" },
  { short: "QUA", long: "quarta-feira" },
  { short: "QUI", long: "quinta-feira" },
  { short: "SEX", long: "sexta-feira" },
  { short: "SÁB", long: "sábado" },
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Data local `AAAA-MM-DD` em São Paulo. */
export function todayInSaoPaulo(now: Date): string {
  const parts = Object.fromEntries(
    DATE_FORMAT.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Mês local `AAAA-MM` em São Paulo. */
export function currentMonthInSaoPaulo(now: Date): string {
  return todayInSaoPaulo(now).slice(0, 7);
}

/** Valida e extrai ano e mês (1–12) de `AAAA-MM`. */
function parseMonth(month: string): { year: number; month: number } {
  const match = MONTH_PATTERN.exec(month);
  if (!match) throw new Error(`Mês inválido: ${month}`);
  return { year: Number(match[1]), month: Number(match[2]) };
}

/** Valida `AAAA-MM-DD` como data real de calendário e retorna timestamp UTC. */
export function parseCalendarDate(value: string): number | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return time;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthRange(month: string): { start: string; end: string } {
  const { year, month: m } = parseMonth(month);
  const lastDay = daysInMonth(year, m);
  return {
    start: `${year}-${pad2(m)}-01`,
    end: `${year}-${pad2(m)}-${pad2(lastDay)}`,
  };
}

export function shiftMonth(month: string, delta: number): string {
  const { year, month: m } = parseMonth(month);
  const shifted = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}`;
}

export type CalendarCell = { date: string; day: number } | null;

/** Grade mensal de domingo a sábado (5 ou 6 semanas; fevereiro de 28 dias iniciando no domingo tem 4). */
export function monthGrid(month: string): CalendarCell[][] {
  const { year, month: m } = parseMonth(month);
  const firstWeekday = new Date(Date.UTC(year, m - 1, 1)).getUTCDay();
  const totalDays = daysInMonth(year, m);
  const totalCells = Math.ceil((firstWeekday + totalDays) / 7) * 7;

  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < totalCells; i += 7) {
    const week: CalendarCell[] = [];
    for (let col = 0; col < 7; col++) {
      const dayNumber = i + col - firstWeekday + 1;
      if (dayNumber < 1 || dayNumber > totalDays) {
        week.push(null);
      } else {
        week.push({
          date: `${year}-${pad2(m)}-${pad2(dayNumber)}`,
          day: dayNumber,
        });
      }
    }
    weeks.push(week);
  }
  return weeks;
}

/**
 * Verifica se o evento cobre a data `AAAA-MM-DD` (inclusivo).
 * Se `endDate < startDate`, considera apenas `startDate`.
 */
export function eventIncludesDay(
  event: Pick<AgendaEvent, "startDate" | "endDate">,
  date: string,
): boolean {
  if (event.endDate < event.startDate) {
    return date === event.startDate;
  }
  return event.startDate <= date && date <= event.endDate;
}

/** Conjunto de datas `AAAA-MM-DD` do mês que possuem ao menos um evento. */
export function daysWithEvents(events: AgendaEvent[], month: string): Set<string> {
  const { start: monthStart, end: monthEnd } = monthRange(month);
  const monthStartMs = parseCalendarDate(monthStart)!;
  const monthEndMs = parseCalendarDate(monthEnd)!;
  const result = new Set<string>();

  for (const event of events) {
    const effectiveEnd = event.endDate < event.startDate ? event.startDate : event.endDate;
    if (effectiveEnd < monthStart || event.startDate > monthEnd) continue;

    const startMs = parseCalendarDate(event.startDate);
    const endMs = parseCalendarDate(effectiveEnd);
    if (startMs === null || endMs === null) continue;

    const fromMs = Math.max(startMs, monthStartMs);
    const toMs = Math.min(endMs, monthEndMs);
    for (let ms = fromMs; ms <= toMs; ms += DAY_MS) {
      const d = new Date(ms);
      result.add(`${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`);
    }
  }
  return result;
}

function compareText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function compareEvents(a: AgendaEvent, b: AgendaEvent): number {
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
  if (!a.allDay) {
    if (a.startTime === null && b.startTime !== null) return 1;
    if (a.startTime !== null && b.startTime === null) return -1;
    if (a.startTime !== null && b.startTime !== null && a.startTime !== b.startTime) {
      return compareText(a.startTime, b.startTime);
    }
  }
  return a.title.localeCompare(b.title, "pt-BR") || compareText(a.id, b.id);
}

/** Eventos que cobrem `date`, ordenados: `allDay` primeiro (por título), depois `startTime` crescente. */
export function eventsForDay(events: AgendaEvent[], date: string): AgendaEvent[] {
  return events.filter((event) => eventIncludesDay(event, date)).sort(compareEvents);
}

export function paginateDayEvents<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    items: items.slice((current - 1) * size, current * size),
    page: current,
    pageCount,
  };
}

export function formatMonthTitle(month: string): string {
  const { year, month: m } = parseMonth(month);
  return `${MONTH_NAMES[m - 1]} ${year}`;
}

export function formatDayHeader(date: string, today: string): string {
  const [, month, day] = date.split("-");
  if (date === today) return `Hoje · ${day}/${month}`;
  const ms = parseCalendarDate(date);
  if (ms === null) return `${day}/${month}`;
  const weekday = WEEKDAY_SHORT[new Date(ms).getUTCDay()];
  return `${weekday} · ${day}/${month}`;
}

export function formatEventTime(
  event: Pick<AgendaEvent, "allDay" | "startTime" | "endTime">,
): string {
  if (event.allDay) return "Dia inteiro";
  if (event.startTime && event.endTime) return `${event.startTime}–${event.endTime}`;
  if (event.startTime) return event.startTime;
  return "—";
}

/** Dia da semana por extenso de uma data `AAAA-MM-DD` ("Domingo" a "Sábado"); inválida, `""`. */
export function formatWeekdayLong(date: string): string {
  const ms = parseCalendarDate(date);
  if (ms === null) return "";
  return WEEKDAY_LONG[new Date(ms).getUTCDay()];
}
