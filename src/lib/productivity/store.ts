import "server-only";

import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { productivityTimers, userPreferences } from "@/db/schema";
import {
  DEFAULT_POMODORO_DURATIONS,
  isPomodoroDurations,
  type PomodoroDurations,
} from "@/lib/preferences/pomodoro-durations";

import { parsePomodoroRow, parseTimerRow, type ProductivityRow } from "./parse-row";
import {
  applyAction,
  DEFAULT_POMODORO_STATE,
  DEFAULT_TIMER_STATE,
  settle,
  toProductivityResponse,
} from "./state";
import type {
  ProductivityAction,
  ProductivityResponse,
  ProductivityState,
  TimerKind,
} from "./types";

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

// Valor salvo inválido vale o padrão; o alerta das preferências é da página (ADR 0005).
async function readDurations(userId: string): Promise<PomodoroDurations> {
  const [row] = await getDb()
    .select({ value: userPreferences.pomodoroDurations })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId));
  return isPomodoroDurations(row?.value) ? row.value : DEFAULT_POMODORO_DURATIONS;
}

function toColumns(state: ProductivityState) {
  return {
    mode: state.kind === "pomodoro" ? state.mode : null,
    status: state.status,
    durationMs: state.durationMs,
    endsAt: state.endsAt === null ? null : new Date(state.endsAt),
    remainingMs: state.remainingMs,
    completedFocus: state.kind === "pomodoro" ? state.completedFocus : 0,
  };
}

const DEFAULTS: Record<TimerKind, ProductivityState> = {
  pomodoro: DEFAULT_POMODORO_STATE,
  timer: DEFAULT_TIMER_STATE,
};

// Cria a linha padrão se faltar e a bloqueia até o fim da transação: leituras e ações do
// mesmo usuário e `kind` são aplicadas uma depois da outra.
async function lockRow(tx: Transaction, userId: string, kind: TimerKind) {
  await tx
    .insert(productivityTimers)
    .values({ userId, kind, ...toColumns(DEFAULTS[kind]) })
    .onConflictDoNothing();
  const [row] = await tx
    .select({
      mode: productivityTimers.mode,
      status: productivityTimers.status,
      durationMs: productivityTimers.durationMs,
      endsAt: productivityTimers.endsAt,
      remainingMs: productivityTimers.remainingMs,
      completedFocus: productivityTimers.completedFocus,
    })
    .from(productivityTimers)
    .where(and(eq(productivityTimers.userId, userId), eq(productivityTimers.kind, kind)))
    .for("update");
  return row as ProductivityRow | undefined;
}

async function writeRow(tx: Transaction, userId: string, state: ProductivityState) {
  await tx
    .update(productivityTimers)
    .set({ ...toColumns(state), updatedAt: new Date() })
    .where(and(eq(productivityTimers.userId, userId), eq(productivityTimers.kind, state.kind)));
}

function sameState(a: ProductivityState, b: ProductivityState) {
  return JSON.stringify(toColumns(a)) === JSON.stringify(toColumns(b));
}

// Lê, fecha a contagem vencida e aplica a ação (se houver) nas duas linhas, sempre na mesma
// ordem (pomodoro, depois timer), para duas transações nunca se travarem.
async function run(
  userId: string,
  action: ProductivityAction | null,
  now: Date,
): Promise<ProductivityResponse> {
  const durations = await readDurations(userId);
  const nowMs = now.getTime();

  return getDb().transaction(async (tx) => {
    const pomodoroRow = await lockRow(tx, userId, "pomodoro");
    const timerRow = await lockRow(tx, userId, "timer");
    const states = {
      pomodoro: parsePomodoroRow(pomodoroRow),
      timer: parseTimerRow(timerRow),
    };

    const next = {
      pomodoro: settle(states.pomodoro, nowMs),
      timer: settle(states.timer, nowMs),
    };
    if (action?.kind === "pomodoro") {
      next.pomodoro = applyAction(next.pomodoro, action, durations, nowMs);
    }
    if (action?.kind === "timer") next.timer = applyAction(next.timer, action, durations, nowMs);

    // Grava só o que mudou. Linha inválida sem ação continua como está até a próxima ação.
    for (const kind of ["pomodoro", "timer"] as const) {
      const changed = next[kind] !== states[kind] && !sameState(next[kind], states[kind]);
      if (changed || action?.kind === kind) await writeRow(tx, userId, next[kind]);
    }

    return toProductivityResponse(next.pomodoro, next.timer, durations, nowMs);
  });
}

export function readProductivity(userId: string, now = new Date()) {
  return run(userId, null, now);
}

export function runProductivityAction(
  userId: string,
  action: ProductivityAction,
  now = new Date(),
) {
  return run(userId, action, now);
}
