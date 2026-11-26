import { afterEach, describe, expect, it, vi } from "vitest";

import { AgendaFetchError, AgendaUnauthorizedError, fetchAgenda } from "./fetch-agenda";

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchAgenda", () => {
  it("busca o intervalo do mês e retorna o corpo validado", async () => {
    const payload = { events: [], syncedAt: "2026-11-26T12:00:00Z" };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, payload));
    vi.stubGlobal("fetch", fetchMock);

    const controller = new AbortController();
    const result = await fetchAgenda("2026-11", controller.signal);

    expect(fetchMock).toHaveBeenCalledWith("/api/agenda?start=2026-11-01&end=2026-11-30", {
      signal: controller.signal,
    });
    expect(result).toEqual(payload);
  });

  it("traduz 401 para AgendaUnauthorizedError de sessão", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, { error: "unauthorized" })));

    await expect(fetchAgenda("2026-11", new AbortController().signal)).rejects.toMatchObject({
      name: "AgendaUnauthorizedError",
      origin: "session",
    });
  });

  it("traduz 403 kairo_unauthorized para AgendaUnauthorizedError de integração", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(403, { error: "kairo_unauthorized" })),
    );

    await expect(fetchAgenda("2026-11", new AbortController().signal)).rejects.toMatchObject({
      name: "AgendaUnauthorizedError",
      origin: "integration",
    });
  });

  it("traduz 403 sem kairo_unauthorized para sessão", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(403, { error: "forbidden" })));

    const error = await fetchAgenda("2026-11", new AbortController().signal).catch((e) => e);
    expect(error).toBeInstanceOf(AgendaUnauthorizedError);
    expect((error as AgendaUnauthorizedError).origin).toBe("session");
  });

  it("remove prefixo kairo_ em erros de fetch", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(503, { error: "kairo_not_configured" })),
    );

    const error = await fetchAgenda("2026-11", new AbortController().signal).catch((e) => e);
    expect(error).toBeInstanceOf(AgendaFetchError);
    expect((error as AgendaFetchError).code).toBe("not_configured");
  });

  it("lança AgendaFetchError invalid_body quando events não é array", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(200, { ok: true })));

    const error = await fetchAgenda("2026-11", new AbortController().signal).catch((e) => e);
    expect(error).toBeInstanceOf(AgendaFetchError);
    expect((error as AgendaFetchError).code).toBe("invalid_body");
  });
});
