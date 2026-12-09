import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import type { AgendaEvent } from "@/lib/agenda/types";

import { AgendaPanel } from "./agenda-panel";

// Painel Agenda no Cabine v2 (SPEC-69): destaque editorial, cabeçalho da grade e estado v2.

function stubFetch(events: AgendaEvent[] = []) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.startsWith("/api/agenda")) {
      return new Response(JSON.stringify({ events, syncedAt: new Date().toISOString() }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAgenda() {
  return render(
    <RefreshRuntimeProvider userId="test-user">
      <AgendaPanel />
    </RefreshRuntimeProvider>,
  );
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("AgendaPanel (SPEC-69)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 2026-08-15 12:00 em São Paulo (sábado).
    vi.setSystemTime(new Date("2026-08-15T15:00:00Z"));
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("mostra o número do dia selecionado com dois dígitos, decorativo e na fonte display (CA6)", async () => {
    stubFetch();
    renderAgenda();
    await flush();

    const number = screen.getByTestId("agenda-day-number");
    expect(number.textContent).toBe("15");
    expect(number.getAttribute("aria-hidden")).toBe("true");
    expect(number.className).toContain("font-v2-display");
    expect(number.className).toContain("tabular-nums");
    screen.getByText("Hoje · 15/08");
    screen.getByText("Sábado");

    act(() => {
      screen.getByRole("button", { name: "2 de Agosto 2026" }).click();
    });
    expect(number.textContent).toBe("02");
    screen.getByText("Dom · 02/08");
    screen.getByText("Domingo");
  });

  it("tem os dias da semana em três letras com o nome inteiro acessível (CA14)", async () => {
    stubFetch();
    renderAgenda();
    await flush();

    const headers = within(screen.getByRole("grid", { name: "Agosto 2026" })).getAllByRole(
      "columnheader",
    );
    expect(headers.map((header) => header.textContent)).toEqual([
      "DOM",
      "SEG",
      "TER",
      "QUA",
      "QUI",
      "SEX",
      "SÁB",
    ]);
    expect(headers[0].getAttribute("aria-label")).toBe("domingo");
    expect(headers[6].getAttribute("aria-label")).toBe("sábado");
  });

  it("usa a paleta v2 no SourceStatus e marca selecionado e hoje (CA5, CA11)", async () => {
    stubFetch();
    renderAgenda();
    await flush();

    expect(screen.getByRole("status").className).toContain("text-v2-muted");
    const today = screen.getByRole("button", { name: "15 de Agosto 2026" });
    expect(today.getAttribute("aria-pressed")).toBe("true");
    expect(today.getAttribute("aria-current")).toBe("date");
    expect(today.className).toContain("bg-v2-accent");
    expect(today.className).toContain("inset-ring-v2-on-accent");

    act(() => {
      screen.getByRole("button", { name: "31 de Agosto 2026" }).click();
    });
    expect(today.getAttribute("aria-pressed")).toBe("false");
    expect(today.className).toContain("inset-ring-v2-accent");
    expect(today.className).not.toContain("bg-v2-accent");
  });
});
