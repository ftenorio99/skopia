import { describe, expect, it } from "vitest";

import type { AgendaEvent, AgendaResponse } from "@/lib/agenda/types";
import type { AttentionCategory, AttentionItem, AttentionSnapshot } from "@/lib/attention/types";
import { DEFAULT_POMODORO_DURATIONS } from "@/lib/preferences/pomodoro-durations";
import type { ProductivitySnapshot } from "@/lib/productivity/types";
import type { SourceSnapshot, SourceState } from "@/lib/runtime/runtime";
import type { SpotifyPlayerSnapshot } from "@/lib/spotify/types";
import type { TaskItem, TasksResponse } from "@/lib/tasks/types";

import { formatBadgeCount, railBadges } from "./rail-badges";

// 2026-12-11 10:00 em São Paulo (UTC-3).
const NOW = Date.parse("2026-12-11T13:00:00Z");

function snap<T>(
  data: T | undefined,
  state: SourceState = "paused",
  extra: Partial<SourceSnapshot<T>> = {},
): SourceSnapshot<T> {
  return {
    state,
    data,
    fetchedAt: data === undefined ? undefined : NOW - 1000,
    error: undefined,
    ...extra,
  };
}

function attention(categories: AttentionCategory[]): AttentionSnapshot {
  const items: AttentionItem[] = categories.map((category, index) => ({
    id: `i${index}`,
    repo: "dono/repo",
    kind: "issue",
    number: index + 1,
    title: `Item ${index}`,
    url: `https://github.com/dono/repo/issues/${index + 1}`,
    updatedAt: "2026-12-11T12:00:00Z",
    category,
  }));
  return { fetchedAt: "2026-12-11T12:59:00Z", viewer: null, repos: [], items, rateLimit: null };
}

function task(id: string, dueDate: string | null, completedAt: string | null = null): TaskItem {
  return {
    id,
    title: id,
    dueDate,
    dueTime: null,
    listName: null,
    repeat: null,
    completedAt,
    createdAt: "2026-12-01T12:00:00Z",
  };
}

function tasks(items: TaskItem[]): TasksResponse {
  return { tasks: items, completedTruncated: false, syncedAt: "2026-12-11T12:59:00Z" };
}

function event(
  id: string,
  startTime: string | null,
  fields: Partial<AgendaEvent> = {},
): AgendaEvent {
  return {
    id,
    title: id,
    allDay: startTime === null,
    startDate: "2026-12-11",
    startTime,
    endDate: "2026-12-11",
    endTime: null,
    ...fields,
  };
}

function agenda(events: AgendaEvent[]): AgendaResponse {
  return { events, syncedAt: "2026-12-11T12:59:00Z" };
}

const IDLE = { status: "idle", durationMs: 25 * 60_000, endsAt: null, remainingMs: null } as const;

function productivity(fields: Partial<ProductivitySnapshot> = {}): ProductivitySnapshot {
  return {
    pomodoro: { ...IDLE, mode: "focus", completedFocus: 0 },
    timer: { ...IDLE, durationMs: 10 * 60_000 },
    durations: DEFAULT_POMODORO_DURATIONS,
    serverNow: "2026-12-11T13:00:00Z",
    clockOffsetMs: 0,
    ...fields,
  };
}

describe("formatBadgeCount", () => {
  it("mostra o número até 99 e 99+ acima", () => {
    expect(formatBadgeCount(7)).toBe("7");
    expect(formatBadgeCount(99)).toBe("99");
    expect(formatBadgeCount(100)).toBe("99+");
  });
});

describe("railBadges", () => {
  it("não devolve selo sem retratos", () => {
    expect(railBadges({}, NOW)).toEqual({});
  });

  it("conta só as seis categorias humanas da Atenção", () => {
    const badges = railBadges(
      { attention: snap(attention(["escalated", "ci_failed", "in_progress", "done"])) },
      NOW,
    );
    expect(badges.attention).toEqual({
      badge: { kind: "count", text: "2" },
      label: "2 pedem você",
    });
  });

  it("usa o singular e o 99+ na Atenção", () => {
    expect(railBadges({ attention: snap(attention(["escalated"])) }, NOW).attention?.label).toBe(
      "1 pede você",
    );
    const many = attention(Array.from({ length: 120 }, () => "ready_for_review" as const));
    expect(railBadges({ attention: snap(many) }, NOW).attention).toEqual({
      badge: { kind: "count", text: "99+" },
      label: "120 pedem você",
    });
  });

  it("não mostra selo da Atenção sem itens humanos", () => {
    expect(
      railBadges({ attention: snap(attention(["in_progress"])) }, NOW).attention,
    ).toBeUndefined();
  });

  it("marca Tarefas com atrasadas abertas", () => {
    const data = tasks([
      task("a", "2026-12-09"),
      task("b", "2026-12-10"),
      task("c", "2026-12-08", "2026-12-10T10:00:00Z"),
      task("d", "2026-12-11"),
      task("e", null),
    ]);
    expect(railBadges({ tasks: snap(data) }, NOW).tasks).toEqual({
      badge: { kind: "overdue" },
      label: "2 atrasadas",
    });
    expect(railBadges({ tasks: snap(tasks([task("a", "2026-12-10")])) }, NOW).tasks?.label).toBe(
      "1 atrasada",
    );
    expect(
      railBadges({ tasks: snap(tasks([task("d", "2026-12-11")])) }, NOW).tasks,
    ).toBeUndefined();
  });

  it("marca a Agenda com compromisso em até 30 min que ainda não começou", () => {
    const at = (time: string) =>
      railBadges({ agenda: snap(agenda([event("x", time)])) }, NOW).agenda;
    expect(at("10:28")).toEqual({ badge: { kind: "soon" }, label: "compromisso em 28 min" });
    expect(at("10:30")?.label).toBe("compromisso em 30 min");
    expect(at("10:31")).toBeUndefined();
    expect(at("10:00")).toBeUndefined();
    expect(at("09:30")).toBeUndefined();
  });

  it("ignora o compromisso em andamento e o de dia inteiro, e acha o próximo", () => {
    const data = agenda([
      event("ongoing", "09:30", { endTime: "11:00" }),
      event("allday", null),
      event("other-day", "10:10", { startDate: "2026-12-12", endDate: "2026-12-12" }),
      event("next", "10:20"),
      event("later", "10:25"),
    ]);
    expect(railBadges({ agenda: snap(data) }, NOW).agenda?.label).toBe("compromisso em 20 min");
  });

  it("marca a Produtividade com o pomodoro rodando e a fração que falta", () => {
    const data = productivity({
      pomodoro: {
        status: "running",
        durationMs: 25 * 60_000,
        endsAt: new Date(NOW + 10 * 60_000).toISOString(),
        remainingMs: null,
        mode: "focus",
        completedFocus: 0,
      },
    });
    expect(railBadges({ productivity: snap(data) }, NOW).productivity).toEqual({
      badge: { kind: "progress", fraction: 0.4 },
      label: "foco rodando",
    });
  });

  it("corrige o relógio pelo do servidor", () => {
    const data = productivity({
      clockOffsetMs: 5 * 60_000,
      pomodoro: {
        status: "running",
        durationMs: 25 * 60_000,
        endsAt: new Date(NOW + 10 * 60_000).toISOString(),
        remainingMs: null,
        mode: "focus",
        completedFocus: 0,
      },
    });
    expect(railBadges({ productivity: snap(data) }, NOW).productivity?.badge).toEqual({
      kind: "progress",
      fraction: 0.2,
    });
  });

  it("marca o timer pausado e a pausa do pomodoro", () => {
    const paused = productivity({
      timer: { status: "paused", durationMs: 10 * 60_000, endsAt: null, remainingMs: 5 * 60_000 },
    });
    expect(railBadges({ productivity: snap(paused) }, NOW).productivity).toEqual({
      badge: { kind: "progress", fraction: 0.5 },
      label: "timer pausado",
    });
    const pause = productivity({
      pomodoro: {
        status: "paused",
        durationMs: 5 * 60_000,
        endsAt: null,
        remainingMs: 60_000,
        mode: "short-break",
        completedFocus: 1,
      },
    });
    expect(railBadges({ productivity: snap(pause) }, NOW).productivity?.label).toBe(
      "pausa curta pausada",
    );
  });

  it("não marca a Produtividade parada ou com a contagem vencida", () => {
    expect(railBadges({ productivity: snap(productivity()) }, NOW).productivity).toBeUndefined();
    const expired = productivity({
      timer: {
        status: "running",
        durationMs: 10 * 60_000,
        endsAt: new Date(NOW - 1000).toISOString(),
        remainingMs: null,
      },
    });
    expect(railBadges({ productivity: snap(expired) }, NOW).productivity).toBeUndefined();
  });

  it("marca o Spotify tocando só com retrato recente", () => {
    const playing = { status: "playing" } as SpotifyPlayerSnapshot;
    expect(railBadges({ spotify: snap(playing) }, NOW).spotify).toEqual({
      badge: { kind: "playing" },
      label: "tocando",
    });
    const old = snap(playing, "paused", { fetchedAt: NOW - 3 * 60_000 });
    expect(railBadges({ spotify: old }, NOW).spotify).toBeUndefined();
    const paused = { status: "paused" } as SpotifyPlayerSnapshot;
    expect(railBadges({ spotify: snap(paused) }, NOW).spotify).toBeUndefined();
  });

  it("some com erro, sem autorização ou sem dado", () => {
    const data = attention(["escalated"]);
    expect(
      railBadges({ attention: snap(data, "stale", { error: new Error("falhou") }) }, NOW).attention,
    ).toBeUndefined();
    expect(railBadges({ attention: snap(data, "unauthorized") }, NOW).attention).toBeUndefined();
    expect(railBadges({ attention: snap<AttentionSnapshot>(undefined, "loading") }, NOW)).toEqual(
      {},
    );
    expect(railBadges({ attention: snap(data, "ready") }, NOW).attention).toBeDefined();
    expect(railBadges({ attention: snap(data, "stale") }, NOW).attention).toBeDefined();
  });
});
