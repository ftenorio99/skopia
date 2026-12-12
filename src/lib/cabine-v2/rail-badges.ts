// Selos de estado do trilho da Cabine v3 (SPEC-93, item 3). Função pura: recebe os últimos
// retratos que o runtime já tem e devolve o selo e o sufixo do nome acessível de cada painel.
// O trilho só lê esses retratos; nunca dispara busca.

import type { AgendaResponse } from "@/lib/agenda/types";
import { summarizeAttention } from "@/lib/attention/view";
import type { AttentionSnapshot } from "@/lib/attention/types";
import type { CountdownView, ProductivitySnapshot } from "@/lib/productivity/types";
import {
  endsAtMs,
  remainingFraction,
  remainingSeconds,
  stoppedSeconds,
} from "@/lib/productivity/view";
import type { SourceSnapshot } from "@/lib/runtime/runtime";
import type { SpotifyPlayerSnapshot } from "@/lib/spotify/types";
import { groupTasks, summarizeTasks, todayInSaoPaulo } from "@/lib/tasks/group";
import type { TasksResponse } from "@/lib/tasks/types";
import { minutesUntilNextStart } from "@/lib/today/next-event";

// Janela do selo da Agenda: compromisso que começa em até 30 min.
export const AGENDA_SOON_MINUTES = 30;
// "Tocando" é efêmero: um retrato do Spotify mais velho que isto não vira selo, porque fora da
// tela a fonte fica pausada e o retrato não se renova.
export const SPOTIFY_MAX_AGE_MS = 2 * 60_000;

export type RailBadge =
  | { kind: "count"; text: string }
  | { kind: "overdue" }
  | { kind: "soon" }
  | { kind: "progress"; fraction: number }
  | { kind: "playing" };

export type RailBadgeInfo = { badge: RailBadge; label: string };

export type RailSnapshots = {
  attention?: SourceSnapshot<AttentionSnapshot>;
  tasks?: SourceSnapshot<TasksResponse>;
  agenda?: SourceSnapshot<AgendaResponse>;
  productivity?: SourceSnapshot<ProductivitySnapshot>;
  spotify?: SourceSnapshot<SpotifyPlayerSnapshot>;
};

export type RailBadges = Partial<
  Record<"attention" | "tasks" | "agenda" | "productivity" | "spotify", RailBadgeInfo>
>;

// Só vale o retrato com dado e sem erro: `loading`, `error` e `unauthorized` não têm selo. O
// estado `paused` (painel fora da tela) conta, com o dado que a fonte já tinha.
function usable<T>(snapshot: SourceSnapshot<T> | undefined): T | undefined {
  if (!snapshot || snapshot.data === undefined || snapshot.error) return undefined;
  if (snapshot.state === "loading" || snapshot.state === "unauthorized") return undefined;
  return snapshot.data;
}

export function formatBadgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

function attentionBadge(data: AttentionSnapshot | undefined): RailBadgeInfo | undefined {
  if (!data) return undefined;
  const { total } = summarizeAttention(data.items);
  if (total <= 0) return undefined;
  return {
    badge: { kind: "count", text: formatBadgeCount(total) },
    label: total === 1 ? "1 pede você" : `${total} pedem você`,
  };
}

function tasksBadge(data: TasksResponse | undefined, now: Date): RailBadgeInfo | undefined {
  if (!data) return undefined;
  const { overdue } = summarizeTasks(groupTasks(data.tasks, todayInSaoPaulo(now)));
  if (overdue <= 0) return undefined;
  return {
    badge: { kind: "overdue" },
    label: overdue === 1 ? "1 atrasada" : `${overdue} atrasadas`,
  };
}

function agendaBadge(data: AgendaResponse | undefined, now: Date): RailBadgeInfo | undefined {
  if (!data) return undefined;
  const minutes = minutesUntilNextStart(data.events, now);
  if (minutes === null || minutes > AGENDA_SOON_MINUTES) return undefined;
  return { badge: { kind: "soon" }, label: `compromisso em ${minutes} min` };
}

type Countdown = { view: CountdownView; name: string; feminine: boolean };

function countdownBadge(
  { view, name, feminine }: Countdown,
  serverNowMs: number,
): RailBadgeInfo | undefined {
  if (view.status === "running") {
    const end = endsAtMs(view);
    if (end === null) return undefined;
    const seconds = remainingSeconds(end, serverNowMs);
    if (seconds <= 0) return undefined;
    return {
      badge: { kind: "progress", fraction: remainingFraction(seconds, view.durationMs) },
      label: `${name} rodando`,
    };
  }
  if (view.status === "paused") {
    return {
      badge: {
        kind: "progress",
        fraction: remainingFraction(stoppedSeconds(view), view.durationMs),
      },
      label: `${name} ${feminine ? "pausada" : "pausado"}`,
    };
  }
  return undefined;
}

const POMODORO_NAMES = {
  focus: { name: "foco", feminine: false },
  "short-break": { name: "pausa curta", feminine: true },
  "long-break": { name: "pausa longa", feminine: true },
} as const;

// O pomodoro tem prioridade sobre o timer quando os dois estão ativos.
function productivityBadge(
  data: ProductivitySnapshot | undefined,
  nowMs: number,
): RailBadgeInfo | undefined {
  if (!data) return undefined;
  const serverNowMs = nowMs + data.clockOffsetMs;
  return (
    countdownBadge({ view: data.pomodoro, ...POMODORO_NAMES[data.pomodoro.mode] }, serverNowMs) ??
    countdownBadge({ view: data.timer, name: "timer", feminine: false }, serverNowMs)
  );
}

function spotifyBadge(
  snapshot: SourceSnapshot<SpotifyPlayerSnapshot> | undefined,
  nowMs: number,
): RailBadgeInfo | undefined {
  const data = usable(snapshot);
  if (!data || data.status !== "playing") return undefined;
  const age = nowMs - (snapshot!.fetchedAt ?? Number.NEGATIVE_INFINITY);
  if (age < 0 || age > SPOTIFY_MAX_AGE_MS) return undefined;
  return { badge: { kind: "playing" }, label: "tocando" };
}

export function railBadges(snapshots: RailSnapshots, nowMs: number): RailBadges {
  const now = new Date(nowMs);
  const entries = {
    attention: attentionBadge(usable(snapshots.attention)),
    tasks: tasksBadge(usable(snapshots.tasks), now),
    agenda: agendaBadge(usable(snapshots.agenda), now),
    productivity: productivityBadge(usable(snapshots.productivity), nowMs),
    spotify: spotifyBadge(snapshots.spotify, nowMs),
  };
  return Object.fromEntries(
    Object.entries(entries).filter(([, info]) => info !== undefined),
  ) as RailBadges;
}
