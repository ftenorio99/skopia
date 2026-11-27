import { describe, expect, it } from "vitest";

import {
  DEFAULT_POMODORO_DURATIONS,
  type PomodoroDurations,
} from "@/lib/preferences/pomodoro-durations";

import {
  applyAction,
  DEFAULT_POMODORO_STATE,
  DEFAULT_TIMER_STATE,
  MINUTE_MS,
  nextMode,
  settle,
  toProductivityResponse,
} from "./state";
import type { PomodoroAction, PomodoroState, TimerAction, TimerState, TimerStatus } from "./types";

const NOW = Date.UTC(2026, 10, 27, 12, 0, 0);
const D = DEFAULT_POMODORO_DURATIONS;

function pomodoro(fields: Partial<PomodoroState> = {}): PomodoroState {
  return { ...DEFAULT_POMODORO_STATE, ...fields };
}

function timer(fields: Partial<TimerState> = {}): TimerState {
  return { ...DEFAULT_TIMER_STATE, ...fields };
}

// Um estado de cada status, com a contagem ainda no futuro.
function pomodoroIn(status: TimerStatus, fields: Partial<PomodoroState> = {}): PomodoroState {
  const base = { mode: "focus" as const, durationMs: 25 * MINUTE_MS, completedFocus: 2, ...fields };
  if (status === "running") return pomodoro({ ...base, status, endsAt: NOW + 10 * MINUTE_MS });
  if (status === "paused") return pomodoro({ ...base, status, remainingMs: 8 * MINUTE_MS });
  return pomodoro({ ...base, status });
}

function timerIn(status: TimerStatus): TimerState {
  const base = { durationMs: 10 * MINUTE_MS };
  if (status === "running") return timer({ ...base, status, endsAt: NOW + 3 * MINUTE_MS });
  if (status === "paused") return timer({ ...base, status, remainingMs: 2 * MINUTE_MS });
  return timer({ ...base, status });
}

const STATUSES: TimerStatus[] = ["idle", "running", "paused", "completed"];

describe("ações do pomodoro (CA2)", () => {
  const act = (state: PomodoroState, action: PomodoroAction, durations: PomodoroDurations = D) =>
    applyAction(state, action, durations, NOW);

  it.each(STATUSES)("select-mode a partir de %s para a contagem sem mudar o contador", (status) => {
    const result = act(pomodoroIn(status), {
      kind: "pomodoro",
      action: "select-mode",
      mode: "short-break",
    });
    expect(result).toEqual(
      pomodoro({
        mode: "short-break",
        status: "idle",
        durationMs: 5 * MINUTE_MS,
        completedFocus: 2,
      }),
    );
  });

  it("start a partir de idle roda com a duração da fase nas preferências atuais", () => {
    const durations = { focus: 50, shortBreak: 10, longBreak: 30 };
    const result = act(pomodoroIn("idle"), { kind: "pomodoro", action: "start" }, durations);
    expect(result).toEqual(
      pomodoro({
        status: "running",
        durationMs: 50 * MINUTE_MS,
        endsAt: NOW + 50 * MINUTE_MS,
        completedFocus: 2,
      }),
    );
  });

  it("start a partir de paused continua com o restante e a duração própria", () => {
    const result = act(pomodoroIn("paused"), { kind: "pomodoro", action: "start" });
    expect(result).toEqual(
      pomodoro({
        status: "running",
        durationMs: 25 * MINUTE_MS,
        endsAt: NOW + 8 * MINUTE_MS,
        completedFocus: 2,
      }),
    );
  });

  it.each(["running", "completed"] as const)("start a partir de %s não muda nada", (status) => {
    const state = pomodoroIn(status);
    expect(act(state, { kind: "pomodoro", action: "start" })).toEqual(state);
  });

  it("pause a partir de running guarda o restante", () => {
    const result = act(pomodoroIn("running"), { kind: "pomodoro", action: "pause" });
    expect(result).toEqual(
      pomodoro({
        status: "paused",
        durationMs: 25 * MINUTE_MS,
        remainingMs: 10 * MINUTE_MS,
        completedFocus: 2,
      }),
    );
  });

  it.each(["idle", "paused", "completed"] as const)(
    "pause a partir de %s não muda nada",
    (status) => {
      const state = pomodoroIn(status);
      expect(act(state, { kind: "pomodoro", action: "pause" })).toEqual(state);
    },
  );

  it.each(["running", "paused"] as const)(
    "reset a partir de %s volta a idle na mesma fase, com o contador",
    (status) => {
      const state = pomodoroIn(status, { mode: "long-break", durationMs: 15 * MINUTE_MS });
      const durations = { focus: 50, shortBreak: 10, longBreak: 30 };
      expect(act(state, { kind: "pomodoro", action: "reset" }, durations)).toEqual(
        pomodoro({
          mode: "long-break",
          status: "idle",
          durationMs: 30 * MINUTE_MS,
          completedFocus: 2,
        }),
      );
    },
  );

  it.each(["idle", "completed"] as const)("reset a partir de %s não muda nada", (status) => {
    const state = pomodoroIn(status);
    expect(act(state, { kind: "pomodoro", action: "reset" })).toEqual(state);
  });

  it("next-phase a partir de completed roda a fase seguinte com a duração dela", () => {
    const state = pomodoroIn("completed", { completedFocus: 4 });
    expect(act(state, { kind: "pomodoro", action: "next-phase" })).toEqual(
      pomodoro({
        mode: "long-break",
        status: "running",
        durationMs: 15 * MINUTE_MS,
        endsAt: NOW + 15 * MINUTE_MS,
        completedFocus: 4,
      }),
    );
  });

  it.each(["idle", "running", "paused"] as const)(
    "next-phase a partir de %s não muda nada",
    (status) => {
      const state = pomodoroIn(status);
      expect(act(state, { kind: "pomodoro", action: "next-phase" })).toEqual(state);
    },
  );

  it("dismiss a partir de completed deixa a mesma fase parada, com a duração cheia", () => {
    const state = pomodoroIn("completed", { mode: "short-break", durationMs: 5 * MINUTE_MS });
    expect(act(state, { kind: "pomodoro", action: "dismiss" })).toEqual(
      pomodoro({
        mode: "short-break",
        status: "idle",
        durationMs: 5 * MINUTE_MS,
        completedFocus: 2,
      }),
    );
  });

  it.each(["idle", "running", "paused"] as const)(
    "dismiss a partir de %s não muda nada",
    (status) => {
      const state = pomodoroIn(status);
      expect(act(state, { kind: "pomodoro", action: "dismiss" })).toEqual(state);
    },
  );

  it("ação do timer não muda o pomodoro", () => {
    const state = pomodoroIn("running");
    expect(applyAction(state, { kind: "timer", action: "pause" }, D, NOW)).toEqual(state);
  });
});

describe("ações do timer (CA2)", () => {
  const act = (state: TimerState, action: TimerAction) => applyAction(state, action, D, NOW);

  it.each(STATUSES)(
    "select-duration a partir de %s fica idle com a duração escolhida",
    (status) => {
      expect(
        act(timerIn(status), { kind: "timer", action: "select-duration", minutes: 30 }),
      ).toEqual(timer({ status: "idle", durationMs: 30 * MINUTE_MS }));
    },
  );

  it("start a partir de idle e de paused", () => {
    expect(act(timerIn("idle"), { kind: "timer", action: "start" })).toEqual(
      timer({ status: "running", durationMs: 10 * MINUTE_MS, endsAt: NOW + 10 * MINUTE_MS }),
    );
    expect(act(timerIn("paused"), { kind: "timer", action: "start" })).toEqual(
      timer({ status: "running", durationMs: 10 * MINUTE_MS, endsAt: NOW + 2 * MINUTE_MS }),
    );
  });

  it.each(["running", "completed"] as const)("start a partir de %s não muda nada", (status) => {
    const state = timerIn(status);
    expect(act(state, { kind: "timer", action: "start" })).toEqual(state);
  });

  it("pause a partir de running", () => {
    expect(act(timerIn("running"), { kind: "timer", action: "pause" })).toEqual(
      timer({ status: "paused", durationMs: 10 * MINUTE_MS, remainingMs: 3 * MINUTE_MS }),
    );
  });

  it.each(["idle", "paused", "completed"] as const)(
    "pause a partir de %s não muda nada",
    (status) => {
      const state = timerIn(status);
      expect(act(state, { kind: "timer", action: "pause" })).toEqual(state);
    },
  );

  it.each(["running", "paused"] as const)(
    "reset a partir de %s volta a idle com a mesma duração",
    (status) => {
      expect(act(timerIn(status), { kind: "timer", action: "reset" })).toEqual(
        timer({ status: "idle", durationMs: 10 * MINUTE_MS }),
      );
    },
  );

  it.each(["idle", "completed"] as const)("reset a partir de %s não muda nada", (status) => {
    const state = timerIn(status);
    expect(act(state, { kind: "timer", action: "reset" })).toEqual(state);
  });

  it("dismiss a partir de completed volta a idle com a mesma duração", () => {
    expect(act(timerIn("completed"), { kind: "timer", action: "dismiss" })).toEqual(
      timer({ status: "idle", durationMs: 10 * MINUTE_MS }),
    );
  });

  it.each(["idle", "running", "paused"] as const)(
    "dismiss a partir de %s não muda nada",
    (status) => {
      const state = timerIn(status);
      expect(act(state, { kind: "timer", action: "dismiss" })).toEqual(state);
    },
  );
});

describe("fim da contagem (CA3)", () => {
  it("endsAt igual a agora conclui; 1 ms antes continua rodando", () => {
    const running = pomodoro({ status: "running", endsAt: NOW, completedFocus: 3 });
    expect(settle(running, NOW)).toEqual(pomodoro({ status: "completed", completedFocus: 4 }));
    expect(settle(running, NOW - 1)).toBe(running);
  });

  it("foco concluído soma 1; pausa concluída não soma", () => {
    const focus = pomodoro({ status: "running", endsAt: NOW - 1, completedFocus: 0 });
    expect(settle(focus, NOW).completedFocus).toBe(1);
    const pause = pomodoro({
      mode: "short-break",
      status: "running",
      endsAt: NOW - 1,
      completedFocus: 1,
    });
    expect(settle(pause, NOW)).toMatchObject({ status: "completed", completedFocus: 1 });
  });

  it("settle sobre completed não soma de novo", () => {
    const done = pomodoro({ status: "completed", completedFocus: 4 });
    expect(settle(settle(done, NOW), NOW + MINUTE_MS)).toBe(done);
  });

  it("o timer vencido conclui sem contador", () => {
    const running = timer({ status: "running", endsAt: NOW - 5 });
    expect(settle(running, NOW)).toEqual(timer({ status: "completed" }));
  });
});

describe("fase seguinte (CA4)", () => {
  it.each([
    [3, "short-break"],
    [4, "long-break"],
    [5, "short-break"],
    [8, "long-break"],
    [0, "short-break"],
  ] as const)("depois de foco com contador %i → %s", (count, expected) => {
    expect(nextMode("focus", count)).toBe(expected);
  });

  it("depois de qualquer pausa → foco", () => {
    expect(nextMode("short-break", 3)).toBe("focus");
    expect(nextMode("long-break", 4)).toBe("focus");
  });

  it("next-phase depois de concluir o 3º foco vai para a pausa curta", () => {
    const state = pomodoro({ status: "running", endsAt: NOW - 1, completedFocus: 2 });
    expect(applyAction(state, { kind: "pomodoro", action: "next-phase" }, D, NOW)).toMatchObject({
      mode: "short-break",
      status: "running",
      completedFocus: 3,
    });
  });
});

describe("pausa e continuação no limite (CA5)", () => {
  it("pausar com o restante 0 fecha como completed, com a soma do foco", () => {
    const state = pomodoro({ status: "running", endsAt: NOW, completedFocus: 1 });
    expect(applyAction(state, { kind: "pomodoro", action: "pause" }, D, NOW)).toEqual(
      pomodoro({ status: "completed", completedFocus: 2 }),
    );
  });

  it("pausar com o restante negativo fecha como completed no timer", () => {
    const state = timer({ status: "running", endsAt: NOW - 1000 });
    expect(applyAction(state, { kind: "timer", action: "pause" }, D, NOW)).toEqual(
      timer({ status: "completed" }),
    );
  });

  it("continuar um paused com 08:00 grava endsAt = agora + 480 000 ms", () => {
    const state = pomodoro({ status: "paused", remainingMs: 480_000 });
    expect(applyAction(state, { kind: "pomodoro", action: "start" }, D, NOW).endsAt).toBe(
      NOW + 480_000,
    );
  });
});

describe("corpo da resposta", () => {
  it("o pomodoro parado mostra a duração das preferências atuais; o pausado, a própria", () => {
    const durations = { focus: 50, shortBreak: 10, longBreak: 30 };
    const idle = toProductivityResponse(pomodoro(), timer(), durations, NOW);
    expect(idle.pomodoro.durationMs).toBe(50 * MINUTE_MS);
    expect(idle.serverNow).toBe(new Date(NOW).toISOString());

    const paused = toProductivityResponse(
      pomodoro({ status: "paused", remainingMs: 8 * MINUTE_MS }),
      timer({ status: "running", endsAt: NOW + 1000 }),
      durations,
      NOW,
    );
    expect(paused.pomodoro).toMatchObject({ durationMs: 25 * MINUTE_MS, remainingMs: 480_000 });
    expect(paused.timer.endsAt).toBe(new Date(NOW + 1000).toISOString());
  });
});
