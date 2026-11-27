"use client";

import { useSyncExternalStore } from "react";

import { isNightModeActive, type NightModeConfig } from "@/lib/preferences/night-mode";

import { getServerSnapshot, getSnapshot, subscribe } from "./clock-store";

// Relógio local do aparelho, atualizado na virada de cada minuto. Nulo no servidor.
export function useNightModeNow(): Date | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useNightModeActive(config: NightModeConfig) {
  const now = useNightModeNow();
  return { active: now ? isNightModeActive(config, now) : false, now };
}
