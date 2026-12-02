import { describe, expect, it } from "vitest";

import { createFakeStorage } from "@/test/fake-storage";

import {
  buildAlertEventId,
  claimAlertEmission,
  MAX_STORED_ALERTS,
  type LockManagerLike,
} from "./alert-dedupe";

function createInMemoryLocks(): LockManagerLike {
  const held = new Set<string>();
  return {
    async request(name, options, callback) {
      if (options.ifAvailable && held.has(name)) {
        return callback(null);
      }
      held.add(name);
      try {
        return await callback({ name, mode: options.mode });
      } finally {
        held.delete(name);
      }
    },
  };
}

describe("alert-dedupe (CA11, CA15)", () => {
  it("buildAlertEventId distingue pomodoro de timer no mesmo endsAt", () => {
    const endsAt = "2026-12-01T22:30:00.000Z";
    const pomo = buildAlertEventId("u1", "pomodoro", endsAt);
    const timer = buildAlertEventId("u1", "timer", endsAt);
    expect(pomo).toBe("u1:pomodoro:2026-12-01T22:30:00.000Z");
    expect(timer).toBe("u1:timer:2026-12-01T22:30:00.000Z");
    expect(pomo).not.toBe(timer);
  });

  it("duas chamadas concorrentes (Promise.all) para o mesmo eventId concedem emissão a apenas uma", async () => {
    const locks = createInMemoryLocks();
    const storage = createFakeStorage();
    const eventId = buildAlertEventId("u1", "pomodoro", "2026-12-01T22:30:00.000Z");

    const results = await Promise.all([
      claimAlertEmission({ userId: "u1", eventId, locks, storage, memorySet: new Set() }),
      claimAlertEmission({ userId: "u1", eventId, locks, storage, memorySet: new Set() }),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(results.filter((v) => !v)).toHaveLength(1);
  });

  it("após recarga (novo memorySet), a identidade persistida no storage impede repetição", async () => {
    const locks = createInMemoryLocks();
    const storage = createFakeStorage();
    const eventId = buildAlertEventId("u1", "timer", "2026-12-01T22:35:00.000Z");

    expect(
      await claimAlertEmission({ userId: "u1", eventId, locks, storage, memorySet: new Set() }),
    ).toBe(true);
    expect(
      await claimAlertEmission({ userId: "u1", eventId, locks, storage, memorySet: new Set() }),
    ).toBe(false);
  });

  it("limita o histórico persistido a MAX_STORED_ALERTS entradas por usuário", async () => {
    const locks = createInMemoryLocks();
    const storage = createFakeStorage();
    for (let i = 0; i < MAX_STORED_ALERTS + 5; i += 1) {
      const eventId = buildAlertEventId("u1", "timer", `2026-12-01T22:${i}:00.000Z`);
      await claimAlertEmission({ userId: "u1", eventId, locks, storage, memorySet: new Set() });
    }
    const stored = JSON.parse(storage.getItem("skopia:productivity-alerts:u1") ?? "[]");
    expect(stored).toHaveLength(MAX_STORED_ALERTS);
    expect(stored[0]).toBe("u1:timer:2026-12-01T22:5:00.000Z");
  });

  it("degrada sem erro quando navigator.locks está ausente ou falha", async () => {
    const storage = createFakeStorage();
    const memorySet = new Set<string>();
    const eventId = buildAlertEventId("u1", "pomodoro", "2026-12-01T22:40:00.000Z");

    expect(
      await claimAlertEmission({ userId: "u1", eventId, locks: null, storage, memorySet }),
    ).toBe(true);
    expect(
      await claimAlertEmission({ userId: "u1", eventId, locks: null, storage, memorySet }),
    ).toBe(false);

    const brokenLocks: LockManagerLike = {
      async request() {
        throw new Error("SecurityError");
      },
    };
    const eventId2 = buildAlertEventId("u1", "timer", "2026-12-01T22:41:00.000Z");
    expect(
      await claimAlertEmission({
        userId: "u1",
        eventId: eventId2,
        locks: brokenLocks,
        storage,
        memorySet: new Set(),
      }),
    ).toBe(true);
  });

  it("degrada sem erro quando localStorage lança exceção", async () => {
    const locks = createInMemoryLocks();
    const memorySet = new Set<string>();
    const brokenStorage = {
      getItem() {
        throw new Error("QuotaExceededError");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
    } as unknown as Storage;
    const eventId = buildAlertEventId("u1", "pomodoro", "2026-12-01T22:42:00.000Z");

    expect(
      await claimAlertEmission({
        userId: "u1",
        eventId,
        locks,
        storage: brokenStorage,
        memorySet,
      }),
    ).toBe(true);
    expect(
      await claimAlertEmission({
        userId: "u1",
        eventId,
        locks,
        storage: brokenStorage,
        memorySet,
      }),
    ).toBe(false);
  });
});
