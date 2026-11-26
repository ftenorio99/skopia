import { currentMonthInSaoPaulo, monthRange, parseCalendarDate } from "@/lib/agenda/calendar";
import type { AgendaEvent, AgendaResponse } from "@/lib/agenda/types";
import { requireSession } from "@/lib/auth/session";
import { getKairoClient } from "@/lib/kairo/client";
import { KairoError } from "@/lib/kairo/errors";
import type { KairoDateRange, KairoErrorCode, KairoEvent } from "@/lib/kairo/types";

// Eventos do kairo para o painel Agenda (SPEC-14, ADR 0006). Erros no formato do ADR 0007.
export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const headers = { "Cache-Control": "no-store" };

const FAILURES: Record<KairoErrorCode, { status: number; error: string }> = {
  unauthorized: { status: 403, error: "kairo_unauthorized" },
  forbidden: { status: 403, error: "kairo_unauthorized" },
  not_found: { status: 502, error: "kairo_invalid_response" },
  not_configured: { status: 503, error: "kairo_not_configured" },
  rate_limited: { status: 429, error: "kairo_rate_limited" },
  unavailable: { status: 502, error: "kairo_unavailable" },
  invalid_response: { status: 502, error: "kairo_invalid_response" },
  invalid_request: { status: 502, error: "kairo_invalid_response" },
};

function failure(status: number, error: string) {
  return Response.json({ error }, { status, headers });
}

function resolveRange(url: URL): KairoDateRange | null {
  const start = url.searchParams.get("start");
  const end = url.searchParams.get("end");

  if (start === null && end === null) {
    return monthRange(currentMonthInSaoPaulo(new Date()));
  }
  if (start === null || end === null) return null;

  const startMs = parseCalendarDate(start);
  const endMs = parseCalendarDate(end);
  if (startMs === null || endMs === null) return null;

  const days = Math.round((endMs - startMs) / DAY_MS);
  if (days < 0 || days > MAX_RANGE_DAYS) return null;

  return { start, end };
}

function toEvents(events: KairoEvent[]): AgendaEvent[] {
  return events
    .filter((event) => event.deletedAt === null)
    .map((event) => ({
      id: event.id,
      title: event.title,
      allDay: event.allDay,
      startDate: event.startDate,
      startTime: event.startTime,
      endDate: event.endDate,
      endTime: event.endTime,
    }));
}

export async function GET(request: Request) {
  try {
    await requireSession();
  } catch {
    return failure(401, "unauthorized");
  }

  const range = resolveRange(new URL(request.url));
  if (!range) {
    return failure(400, "invalid_request");
  }

  try {
    const client = getKairoClient();
    const result = await client.listEvents(range, { signal: request.signal });
    const body: AgendaResponse = {
      events: toEvents(result.data),
      syncedAt: result.syncedAt,
    };
    return Response.json(body, { headers });
  } catch (error) {
    if (error instanceof KairoError) {
      const { status, error: code } = FAILURES[error.code];
      return failure(status, code);
    }
    return failure(500, "internal");
  }
}
