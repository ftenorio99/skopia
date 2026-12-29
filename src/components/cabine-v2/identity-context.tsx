"use client";

import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

import {
  DEFAULT_IDENTITY,
  DEFAULT_THEME,
  type Identity,
  type Theme,
} from "@/lib/preferences/options";

type IdentityValue = {
  identity: Identity;
  theme: Theme;
  // Preferência de alertas em "Visual e som": libera os sinais sonoros da identidade Evangelion.
  alertSound: boolean;
  userId: string;
};

const IdentityContext = createContext<IdentityValue>({
  identity: DEFAULT_IDENTITY,
  theme: DEFAULT_THEME,
  alertSound: false,
  userId: "",
});

// Identidade ativa para os poucos pontos em que ela troca o componente, e não só os tokens
// (SPEC-122, ADR 0009). O CSS continua lendo o `data-identity` do <html>.
export function useIdentity(): IdentityValue {
  return useContext(IdentityContext);
}

export function useIsEva(): boolean {
  return useIdentity().identity === "eva";
}

export function useIsScifi(): boolean {
  return useIdentity().identity === "scifi";
}

export function IdentityProvider({
  identity,
  theme,
  alertSound,
  userId,
  children,
}: IdentityValue & { children: ReactNode }) {
  const value = useMemo(
    () => ({ identity, theme, alertSound, userId }),
    [identity, theme, alertSound, userId],
  );
  return <IdentityContext value={value}>{children}</IdentityContext>;
}
