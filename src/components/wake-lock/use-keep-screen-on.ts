"use client";

import { useSyncExternalStore } from "react";

import { readKeepScreenOn, subscribeKeepScreenOn } from "@/lib/wake-lock/keep-screen-on";

// O servidor não conhece a escolha, que é do aparelho: o HTML sai com ela desligada.
export function useKeepScreenOn(): boolean {
  return useSyncExternalStore(subscribeKeepScreenOn, readKeepScreenOn, () => false);
}
