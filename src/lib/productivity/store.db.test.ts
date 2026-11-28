import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { productivityTimers, user, userPreferences } from "@/db/schema";
import { resetAuthTables } from "@/test/db";

import { MINUTE_MS } from "./state";
import { readProductivity, runProductivityAction } from "./store";

const USER_ID = "user-productivity-1";
const OTHER_ID = "user-productivity-2";
const NOW = new Date("2026-11-27T12:00:00Z");

async function createUser(id: string) {
  await getDb()
    .insert(user)
    .values({ id, name: id, email: `${id}@exemplo.com` });
}

type Row = typeof productivityTimers.$inferInsert;

async function insertRow(row: Omit<Row, "userId"> & { userId?: string }) {
  await getDb()
    .insert(productivityTimers)
    .values({ userId: USER_ID, ...row });
}

async function rowOf(kind: string, userId = USER_ID) {
  const [row] = await getDb()
    .select()
    .from(productivityTimers)
    .where(and(eq(productivityTimers.userId, userId), eq(productivityTimers.kind, kind)));
  return row;
}

beforeEach(async () => {
  await resetAuthTables();
  await createUser(USER_ID);
  await createUser(OTHER_ID);
});

describe("tabela productivity_timers (CA1)", () => {
  it("sem linha, lê os padrões e cria as duas linhas", async () => {
    const body = await readProductivity(USER_ID, NOW);
    expect(body).toEqual({
      pomodoro: {
        mode: "focus",
        status: "idle",
        durationMs: 25 * MINUTE_MS,
        endsAt: null,
        remainingMs: null,
        completedFocus: 0,
      },
      timer: { status: "idle", durationMs: 5 * MINUTE_MS, endsAt: null, remainingMs: null },
      durations: { focus: 25, shortBreak: 5, longBreak: 15 },
      serverNow: NOW.toISOString(),
    });
    expect(await rowOf("pomodoro")).toMatchObject({ status: "idle", completedFocus: 0 });
    expect(await rowOf("timer")).toMatchObject({ status: "idle", mode: null });
  });

  it("grava a ação e lê de volta, com as durações das preferências", async () => {
    await getDb()
      .insert(userPreferences)
      .values({ userId: USER_ID, pomodoroDurations: { focus: 50, shortBreak: 10, longBreak: 30 } });

    const started = await runProductivityAction(
      USER_ID,
      { kind: "pomodoro", action: "start" },
      NOW,
    );
    expect(started.pomodoro).toMatchObject({
      status: "running",
      durationMs: 50 * MINUTE_MS,
      endsAt: new Date(NOW.getTime() + 50 * MINUTE_MS).toISOString(),
    });
    expect(started.durations).toEqual({ focus: 50, shortBreak: 10, longBreak: 30 });

    const row = await rowOf("pomodoro");
    expect(row.endsAt?.getTime()).toBe(NOW.getTime() + 50 * MINUTE_MS);

    const later = new Date(NOW.getTime() + MINUTE_MS);
    const paused = await runProductivityAction(
      USER_ID,
      { kind: "pomodoro", action: "pause" },
      later,
    );
    expect(paused.pomodoro).toMatchObject({ status: "paused", remainingMs: 49 * MINUTE_MS });
    expect(await rowOf("pomodoro")).toMatchObject({ status: "paused", endsAt: null });
  });

  it("apaga as linhas junto com o usuário (on delete cascade)", async () => {
    await readProductivity(USER_ID, NOW);
    await getDb().delete(user).where(eq(user.id, USER_ID));
    expect(await getDb().select().from(productivityTimers)).toHaveLength(0);
  });
});

describe("concorrência", () => {
  it("duas leituras simultâneas de um foco vencido somam uma vez só (CA7)", async () => {
    await insertRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MINUTE_MS,
      endsAt: new Date(NOW.getTime() - MINUTE_MS),
      completedFocus: 3,
    });

    const [a, b] = await Promise.all([
      readProductivity(USER_ID, NOW),
      readProductivity(USER_ID, NOW),
    ]);
    expect(a.pomodoro).toMatchObject({ status: "completed", completedFocus: 4 });
    expect(b.pomodoro).toMatchObject({ status: "completed", completedFocus: 4 });
    expect(await rowOf("pomodoro")).toMatchObject({ status: "completed", completedFocus: 4 });

    await readProductivity(USER_ID, new Date(NOW.getTime() + MINUTE_MS));
    expect((await rowOf("pomodoro")).completedFocus).toBe(4);
  });

  it("start e pause em paralelo terminam num estado coerente (CA8)", async () => {
    await readProductivity(USER_ID, NOW);
    await Promise.all([
      runProductivityAction(USER_ID, { kind: "timer", action: "start" }, NOW),
      runProductivityAction(USER_ID, { kind: "timer", action: "pause" }, NOW),
    ]);
    const row = await rowOf("timer");
    if (row.status === "running") {
      expect(row.endsAt).not.toBeNull();
      expect(row.remainingMs).toBeNull();
    } else {
      expect(row.status).toBe("paused");
      expect(row.remainingMs).toBeGreaterThan(0);
      expect(row.endsAt).toBeNull();
    }
  });

  it("dois start em paralelo deixam um endsAt só, o do primeiro aplicado (CA8)", async () => {
    await readProductivity(USER_ID, NOW);
    const first = new Date(NOW.getTime() + 1000);
    const second = new Date(NOW.getTime() + 2000);
    const results = await Promise.all([
      runProductivityAction(USER_ID, { kind: "pomodoro", action: "start" }, first),
      runProductivityAction(USER_ID, { kind: "pomodoro", action: "start" }, second),
    ]);
    const row = await rowOf("pomodoro");
    expect(row.status).toBe("running");
    expect(results[0].pomodoro.endsAt).toBe(results[1].pomodoro.endsAt);
    expect(row.endsAt?.toISOString()).toBe(results[0].pomodoro.endsAt);
  });
});

describe("linha inválida (CA10)", () => {
  it.each([
    ["status xyz", { kind: "pomodoro", mode: "focus", status: "xyz", durationMs: 60_000 }],
    [
      "running sem endsAt",
      { kind: "pomodoro", mode: "focus", status: "running", durationMs: 60_000 },
    ],
    ["mode desconhecido", { kind: "pomodoro", mode: "nap", status: "idle", durationMs: 60_000 }],
    ["timer de 7 min", { kind: "timer", mode: null, status: "idle", durationMs: 7 * MINUTE_MS }],
  ] as const)("%s vale o padrão e a próxima ação grava por cima", async (_name, fields) => {
    await insertRow({ ...fields });
    const body = await readProductivity(USER_ID, NOW);
    if (fields.kind === "pomodoro") {
      expect(body.pomodoro).toMatchObject({ status: "idle", mode: "focus", completedFocus: 0 });
    } else {
      expect(body.timer).toMatchObject({ status: "idle", durationMs: 5 * MINUTE_MS });
    }

    await runProductivityAction(USER_ID, { kind: fields.kind, action: "start" }, NOW);
    expect(await rowOf(fields.kind)).toMatchObject({ status: "running" });
  });
});

describe("outro usuário (CA26)", () => {
  it("não lê nem altera a linha de outro usuário", async () => {
    const endsAt = new Date(NOW.getTime() + 3 * MINUTE_MS);
    await insertRow({
      userId: OTHER_ID,
      kind: "timer",
      mode: null,
      status: "running",
      durationMs: 10 * MINUTE_MS,
      endsAt,
    });

    const body = await readProductivity(USER_ID, NOW);
    expect(body.timer.status).toBe("idle");
    await runProductivityAction(USER_ID, { kind: "timer", action: "start" }, NOW);
    await runProductivityAction(USER_ID, { kind: "timer", action: "reset" }, NOW);

    expect(await rowOf("timer", OTHER_ID)).toMatchObject({
      status: "running",
      durationMs: 10 * MINUTE_MS,
      endsAt,
    });
  });
});
