import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import type { AgendaEvent } from "@/lib/agenda/types";
import { formatClockTime, formatTodayDate } from "@/lib/preferences/clocks";
import type { TaskItem } from "@/lib/tasks/types";

import { TodayPanel } from "./today-panel";

type MockData = {
  events?: AgendaEvent[];
  tasks?: TaskItem[];
};

function stubFetch({ events = [], tasks = [] }: MockData = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.startsWith("/api/agenda")) {
      return new Response(JSON.stringify({ events, syncedAt: new Date().toISOString() }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.startsWith("/api/tasks")) {
      return new Response(
        JSON.stringify({ tasks, completedTruncated: false, syncedAt: new Date().toISOString() }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

// O relógio principal tem os dois-pontos num <span> (cor do `precision`, SPEC-65): o texto
// fica dividido em nós, então ele é procurado pelo textContent do <time>.
function getTime(text: string) {
  return screen.getByText(
    (_, element) => element?.tagName === "TIME" && element.textContent === text,
  );
}

function renderToday(
  clocks: Parameters<typeof TodayPanel>[0]["clocks"] = [],
  weatherLocation: Parameters<typeof TodayPanel>[0]["weatherLocation"] = null,
) {
  return render(
    <RefreshRuntimeProvider userId="test-user">
      <TodayPanel clocks={clocks} weatherLocation={weatherLocation} />
    </RefreshRuntimeProvider>,
  );
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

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

function makeTask(id: string, fields: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title: id,
    dueDate: "2026-01-15",
    dueTime: null,
    listName: null,
    repeat: null,
    completedAt: null,
    createdAt: "2026-01-01T12:00:00Z",
    ...fields,
  };
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("TodayPanel", () => {
  it("exibe o relógio principal em 24h tabular-nums e a data em português sem fusos secundários (CA2; CA4 da #115)", async () => {
    vi.useFakeTimers();
    const fixed = new Date("2026-01-15T10:30:15-03:00");
    vi.setSystemTime(fixed);
    stubFetch();

    renderToday([]);
    await flush();

    const expectedTime = formatClockTime(fixed);
    const expectedDate = formatTodayDate(fixed);

    const timeEl = getTime(expectedTime);
    expect(timeEl.tagName).toBe("TIME");
    expect(timeEl.className).toContain("tabular-nums");
    expect(timeEl.className).toContain("font-v2-display");
    // #115: o texto é o do formatTodayDate, sem corte nem elemento novo; a caixa fica no CSS.
    const dateEl = screen.getByText(expectedDate);
    expect(dateEl.textContent).toBe(expectedDate);
    expect(dateEl.childElementCount).toBe(0);
    expect(dateEl.className).not.toContain("truncate");
    expect(dateEl.parentElement!.querySelectorAll("p")).toHaveLength(1);
    expect(screen.queryByRole("list", { name: "Relógios de outros fusos" })).toBeNull();
  });

  it("exibe os relógios secundários com rótulo customizado ou nome derivado do fuso (CA5)", async () => {
    vi.useFakeTimers();
    const fixed = new Date("2026-01-15T13:30:00Z");
    vi.setSystemTime(fixed);
    stubFetch();

    renderToday([
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ]);
    await flush();

    const list = screen.getByRole("list", { name: "Relógios de outros fusos" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);

    expect(within(items[0]).getByText("Nova York")).toBeTruthy();
    expect(within(items[0]).getByText(formatClockTime(fixed, "America/New_York"))).toBeTruthy();

    expect(within(items[1]).getByText("London")).toBeTruthy();
    expect(within(items[1]).getByText(formatClockTime(fixed, "Europe/London"))).toBeTruthy();
  });

  it("atualiza o relógio principal e os secundários na virada do minuto (CA6)", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-01-15T13:30:45Z");
    vi.setSystemTime(start);
    stubFetch();

    const secondaryZone = "Pacific/Kiritimati";
    renderToday([{ timeZone: secondaryZone, label: "Kiritimati" }]);
    await flush();

    expect(getTime(formatClockTime(start))).toBeTruthy();
    expect(screen.getByText(formatClockTime(start, secondaryZone))).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    const next = new Date("2026-01-15T13:31:00Z");
    expect(getTime(formatClockTime(next))).toBeTruthy();
    expect(screen.getByText(formatClockTime(next, secondaryZone))).toBeTruthy();
  });

  it("renderiza rótulo com HTML como texto puro", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T13:30:00Z"));
    stubFetch();

    const { container } = renderToday([{ timeZone: "UTC", label: "<script>alert(1)</script>" }]);
    await flush();

    expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();
    expect(container.querySelector("script")).toBeNull();
  });

  it("mostra mensagens de vazio distintas para sem eventos e agenda encerrada (CA5)", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T10:30:00-03:00"));
    stubFetch({ events: [] });

    renderToday();
    await flush();

    const eventCard = screen.getByRole("region", { name: "Próximo compromisso" });
    expect(within(eventCard).getByText("Sem eventos hoje.")).toBeTruthy();

    cleanup();
    localStorage.clear();

    stubFetch({
      events: [makeEvent("done", { title: "Café", startTime: "08:00", endTime: "09:00" })],
    });
    renderToday();
    await flush();

    const endedCard = screen.getByRole("region", { name: "Próximo compromisso" });
    expect(within(endedCard).getByText("Agenda encerrada por hoje.")).toBeTruthy();
  });

  it("mostra resumo de tarefas no singular, plural com +N e vazio, sem botão de concluir nem criar (CA7, CA9)", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T10:30:00-03:00"));
    stubFetch({ tasks: [] });

    renderToday();
    await flush();

    const emptyCard = screen.getByRole("region", { name: "Tarefas do dia" });
    expect(within(emptyCard).getByText("Nenhuma tarefa para hoje.")).toBeTruthy();

    cleanup();
    localStorage.clear();

    stubFetch({
      tasks: [makeTask("unica", { title: "Revisar contrato", dueDate: "2026-01-15" })],
    });
    renderToday();
    await flush();

    const singleCard = screen.getByRole("region", { name: "Tarefas do dia" });
    expect(within(singleCard).getByText("1 tarefa")).toBeTruthy();
    expect(within(singleCard).getByText("Revisar contrato")).toBeTruthy();
    expect(within(singleCard).queryByText(/^\+\d+$/)).toBeNull();

    cleanup();
    localStorage.clear();

    stubFetch({
      tasks: [
        makeTask("hoje", { title: "Tarefa de hoje", dueDate: "2026-01-15" }),
        makeTask("atrasada", {
          title: "Pagar boleto",
          dueDate: "2026-01-14",
          listName: "Finanças",
        }),
        makeTask("hoje-2", { title: "Outra de hoje", dueDate: "2026-01-15" }),
      ],
    });
    renderToday();
    await flush();

    const multiCard = screen.getByRole("region", { name: "Tarefas do dia" });
    expect(within(multiCard).getByText("3 tarefas")).toBeTruthy();
    expect(within(multiCard).getByText("Pagar boleto")).toBeTruthy();
    expect(within(multiCard).getByText("Atrasada")).toBeTruthy();
    expect(within(multiCard).getByText("+2")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Concluir/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /Criar tarefa/i })).toBeNull();
  });

  it("recalcula a situação e a escolha do compromisso na virada do minuto sem nova busca (CA8)", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T10:29:45-03:00"));
    const fetchMock = stubFetch({
      events: [
        makeEvent("e1", { title: "Daily", startTime: "10:30", endTime: "10:31" }),
        makeEvent("e2", { title: "Alinhamento", startTime: "10:45", endTime: "11:30" }),
      ],
    });

    renderToday();
    await flush();

    const agendaCalls = () =>
      fetchMock.mock.calls.filter(([url]) => String(url).startsWith("/api/agenda")).length;
    expect(agendaCalls()).toBe(1);
    const card = screen.getByRole("region", { name: "Próximo compromisso" });
    expect(within(card).getByText("Daily")).toBeTruthy();
    expect(within(card).getByText("Em 1 min")).toBeTruthy();

    // Avança 15s para 10:30:00 -> Daily entra em andamento.
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(within(card).getByText("Em andamento")).toBeTruthy();

    // Avança 60s para 10:31:00 -> Daily termina, Alinhamento assume em 14 min.
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(within(card).getByText("Alinhamento")).toBeTruthy();
    expect(within(card).getByText("Em 14 min")).toBeTruthy();
    expect(agendaCalls()).toBe(1);
  });

  it("separa a coluna do tempo da área complementar, com os decorativos fora da árvore de acessibilidade (SPEC-65)", async () => {
    vi.useFakeTimers();
    const now = new Date("2026-01-15T10:30:00-03:00");
    vi.setSystemTime(now);
    stubFetch();

    renderToday([{ timeZone: "America/New_York", label: "Nova York" }]);
    await flush();

    const time = screen.getByTestId("today-time");
    const complement = screen.getByTestId("today-complement");
    // O relógio principal segue o fuso da máquina (UTC no CI): o esperado vem do mesmo formatador.
    expect(time.contains(getTime(formatClockTime(now)))).toBe(true);
    expect(within(time).getByRole("list", { name: "Relógios de outros fusos" })).toBeTruthy();
    expect(within(complement).getByRole("region", { name: "Próximo compromisso" })).toBeTruthy();
    expect(within(complement).getByRole("region", { name: "Tarefas do dia" })).toBeTruthy();

    const decorative = screen
      .getByTestId("today-clock-module")
      .querySelectorAll("span[aria-hidden='true']");
    expect(decorative).toHaveLength(2);
  });
});
