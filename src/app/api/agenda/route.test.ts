// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { requireSession, type Session } from "@/lib/auth/session";
import { getKairoClient, type KairoClient } from "@/lib/kairo/client";
import { KairoError } from "@/lib/kairo/errors";
import type { KairoErrorCode, KairoEvent } from "@/lib/kairo/types";

import { GET } from "./route";

vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/kairo/client", () => ({ getKairoClient: vi.fn() }));

const SYNCED_AT = "2026-11-26T12:00:00Z";
const listEvents = vi.fn<KairoClient["listEvents"]>();

function kairoEvent(id: string, fields: Partial<KairoEvent> = {}): KairoEvent {
  return {
    id,
    title: `Evento ${id}`,
    description: "descrição ignorada",
    location: "local ignorado",
    allDay: false,
    startDate: "2026-11-26",
    startTime: "10:00",
    endDate: "2026-11-26",
    endTime: "11:00",
    repeat: null,
    repeatUntil: null,
    occurrenceDate: "2026-11-26",
    createdAt: "2026-11-01T12:00:00Z",
    updatedAt: "2026-11-01T12:00:00Z",
    deletedAt: null,
    ...fields,
  };
}

const makeRequest = (query = "") => new Request(`http://localhost/api/agenda${query}`);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-26T12:00:00-03:00"));
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({} as Session);
  listEvents.mockReset().mockResolvedValue({ data: [], syncedAt: SYNCED_AT });
  vi.mocked(getKairoClient)
    .mockReset()
    .mockReturnValue({ listEvents } as unknown as KairoClient);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/agenda", () => {
  it("sem sessão responde 401 sem chamar o kairo (CA1)", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));

    const response = await GET(makeRequest());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(getKairoClient).not.toHaveBeenCalled();
    expect(listEvents).not.toHaveBeenCalled();
  });

  it("sem query busca o mês atual em America/Sao_Paulo e descarta deletedAt !== null (CA2)", async () => {
    listEvents.mockResolvedValue({
      data: [
        kairoEvent("e1", { title: "Reunião" }),
        kairoEvent("e2", { title: "Excluído", deletedAt: "2026-11-20T10:00:00Z" }),
      ],
      syncedAt: SYNCED_AT,
    });

    const response = await GET(makeRequest());

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(listEvents).toHaveBeenCalledWith(
      { start: "2026-11-01", end: "2026-11-30" },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await response.json()).toEqual({
      events: [
        {
          id: "e1",
          title: "Reunião",
          allDay: false,
          startDate: "2026-11-26",
          startTime: "10:00",
          endDate: "2026-11-26",
          endTime: "11:00",
        },
      ],
      syncedAt: SYNCED_AT,
    });
  });

  it("com start e end válidos repassa o intervalo a listEvents (CA2)", async () => {
    const response = await GET(makeRequest("?start=2026-12-01&end=2026-12-31"));

    expect(response.status).toBe(200);
    expect(listEvents).toHaveBeenCalledWith(
      { start: "2026-12-01", end: "2026-12-31" },
      expect.anything(),
    );
  });

  it.each([
    ["apenas start", "?start=2026-11-01"],
    ["apenas end", "?end=2026-11-30"],
    ["formato inválido", "?start=2026-11-1&end=2026-11-30"],
    ["data inexistente", "?start=2026-02-30&end=2026-03-01"],
    ["end < start", "?start=2026-11-10&end=2026-11-09"],
    ["intervalo > 366 dias", "?start=2026-01-01&end=2027-01-03"],
  ])("responde 400 invalid_request para %s (CA3)", async (_, query) => {
    const response = await GET(makeRequest(query));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(listEvents).not.toHaveBeenCalled();
  });

  it.each<[KairoErrorCode, number, string]>([
    ["unauthorized", 403, "kairo_unauthorized"],
    ["forbidden", 403, "kairo_unauthorized"],
    ["not_configured", 503, "kairo_not_configured"],
    ["rate_limited", 429, "kairo_rate_limited"],
    ["unavailable", 502, "kairo_unavailable"],
    ["invalid_response", 502, "kairo_invalid_response"],
    ["invalid_request", 502, "kairo_invalid_response"],
  ])("mapeia KairoError %s para %i %s (CA4)", async (code, status, error) => {
    listEvents.mockRejectedValue(new KairoError(code));

    const response = await GET(makeRequest());

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("mapeia erro inesperado para 500 internal", async () => {
    listEvents.mockRejectedValue(new Error("boom"));

    const response = await GET(makeRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal" });
  });
});
