import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { userPreferences } from "@/db/schema";

import type { PreferencesRow, PreferencesValue } from "./parse";

// Linha de preferências do usuário, ou `undefined` se ele nunca salvou.
export async function getUserPreferences(userId: string): Promise<PreferencesRow | undefined> {
  const [row] = await getDb()
    .select({
      theme: userPreferences.theme,
      accent: userPreferences.accent,
      panels: userPreferences.panels,
      clocks: userPreferences.clocks,
      weatherLocation: userPreferences.weatherLocation,
      nightMode: userPreferences.nightMode,
      pomodoroDurations: userPreferences.pomodoroDurations,
      productivityAlerts: userPreferences.productivityAlerts,
      identity: userPreferences.identity,
      attentionRepos: userPreferences.attentionRepos,
    })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId));
  return row;
}

// Cria a linha ou atualiza a existente: nunca há duas linhas por usuário (ADR 0005). Grava
// também a identidade e a cor de ação como guardada, inclusive `identity` (SPEC-64).
export async function saveUserPreferences(userId: string, value: PreferencesValue): Promise<void> {
  const columns = {
    theme: value.theme,
    accent: value.accent,
    panels: value.panels,
    clocks: value.clocks,
    weatherLocation: value.weatherLocation,
    nightMode: value.nightMode,
    pomodoroDurations: value.pomodoroDurations,
    productivityAlerts: value.productivityAlerts,
    identity: value.identity,
    attentionRepos: value.attentionRepos,
  };
  await getDb()
    .insert(userPreferences)
    .values({ userId, ...columns })
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: { ...columns, updatedAt: new Date() },
    });
}
