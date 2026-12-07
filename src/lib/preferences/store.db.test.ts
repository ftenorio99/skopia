import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { user, userPreferences } from "@/db/schema";
import { resetAuthTables } from "@/test/db";

import { getUserPreferences, saveUserPreferences } from "./store";

const USER_ID = "user-prefs-1";

async function createUser(id = USER_ID) {
  await getDb()
    .insert(user)
    .values({ id, name: "Eu", email: `${id}@exemplo.com` });
}

describe("preferências no banco (CA1, CA3)", () => {
  beforeEach(async () => {
    await resetAuthTables();
    await createUser();
  });

  it("lê linha ausente como undefined", async () => {
    expect(await getUserPreferences(USER_ID)).toBeUndefined();
  });

  it("cria a linha e depois atualiza a mesma, sem duplicar", async () => {
    const weatherLocation = {
      name: "Brasília",
      latitude: -15.79,
      longitude: -47.88,
      timeZone: "America/Sao_Paulo",
    };
    await saveUserPreferences(USER_ID, {
      theme: "light",
      accent: "blue",
      panels: { order: ["tasks", "today", "agenda"], hidden: ["agenda"], initial: "today" },
      clocks: [{ timeZone: "America/New_York", label: "Nova York" }],
      weatherLocation,
      nightMode: { enabled: true, start: "22:00", end: "06:00" },
      pomodoroDurations: { focus: 50, shortBreak: 10, longBreak: 30 },
      productivityAlerts: { alertMode: "visual-vibration", notifyOnComplete: true },
    });
    expect(await getUserPreferences(USER_ID)).toEqual({
      theme: "light",
      accent: "blue",
      panels: { order: ["tasks", "today", "agenda"], hidden: ["agenda"], initial: "today" },
      clocks: [{ timeZone: "America/New_York", label: "Nova York" }],
      weatherLocation,
      nightMode: { enabled: true, start: "22:00", end: "06:00" },
      pomodoroDurations: { focus: 50, shortBreak: 10, longBreak: 30 },
      productivityAlerts: { alertMode: "visual-vibration", notifyOnComplete: true },
      identity: null,
    });

    const [before] = await getDb().select().from(userPreferences);
    await saveUserPreferences(USER_ID, {
      theme: "dark",
      accent: "amber",
      panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "agenda" },
      clocks: [
        { timeZone: "Europe/London", label: null },
        { timeZone: "Asia/Tokyo", label: "Tóquio" },
      ],
      weatherLocation: null,
      nightMode: { enabled: false, start: "23:00", end: "07:00" },
      pomodoroDurations: { focus: 1, shortBreak: 180, longBreak: 15 },
      productivityAlerts: { alertMode: "visual", notifyOnComplete: false },
    });

    const rows = await getDb().select().from(userPreferences);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId: USER_ID,
      theme: "dark",
      accent: "amber",
      panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "agenda" },
      clocks: [
        { timeZone: "Europe/London", label: null },
        { timeZone: "Asia/Tokyo", label: "Tóquio" },
      ],
      weatherLocation: null,
      nightMode: { enabled: false, start: "23:00", end: "07:00" },
      pomodoroDurations: { focus: 1, shortBreak: 180, longBreak: 15 },
      productivityAlerts: { alertMode: "visual", notifyOnComplete: false },
    });
    expect(rows[0].updatedAt.getTime()).toBeGreaterThanOrEqual(before.updatedAt.getTime());
  });

  it("lê de volta valores que o app não reconhece, sem recusar no banco", async () => {
    await getDb()
      .insert(userPreferences)
      .values({
        userId: USER_ID,
        theme: "sepia",
        accent: "Blue",
        panels: "texto",
        clocks: "invalido",
        weatherLocation: "invalido",
        nightMode: "invalido",
        pomodoroDurations: { focus: "abc" },
        productivityAlerts: "invalido",
        identity: "neon",
      });
    expect(await getUserPreferences(USER_ID)).toEqual({
      theme: "sepia",
      accent: "Blue",
      panels: "texto",
      clocks: "invalido",
      weatherLocation: "invalido",
      nightMode: "invalido",
      pomodoroDurations: { focus: "abc" },
      productivityAlerts: "invalido",
      identity: "neon",
    });
  });

  it("apaga as preferências junto com o usuário (on delete cascade)", async () => {
    await saveUserPreferences(USER_ID, {
      theme: "light",
      accent: "green",
      panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "today" },
      clocks: [],
      weatherLocation: null,
      nightMode: { enabled: false, start: "22:00", end: "06:00" },
      pomodoroDurations: { focus: 25, shortBreak: 5, longBreak: 15 },
      productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: false },
    });
    await getDb().delete(user).where(eq(user.id, USER_ID));
    expect(await getDb().select().from(userPreferences)).toHaveLength(0);
  });

  it("lê a identidade guardada e a preserva ao salvar o formulário de /settings (CA1, CA6 da SPEC-63)", async () => {
    await getDb()
      .insert(userPreferences)
      .values({ userId: USER_ID, identity: "ambient", accent: "identity" });
    expect(await getUserPreferences(USER_ID)).toMatchObject({
      identity: "ambient",
      accent: "identity",
    });

    await saveUserPreferences(USER_ID, {
      theme: "dark",
      accent: "cyan",
      panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "today" },
      clocks: [],
      weatherLocation: null,
      nightMode: { enabled: false, start: "22:00", end: "06:00" },
      pomodoroDurations: { focus: 25, shortBreak: 5, longBreak: 15 },
      productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: false },
    });

    const [row] = await getDb().select().from(userPreferences);
    expect(row).toMatchObject({ identity: "ambient", accent: "cyan" });
  });
});
