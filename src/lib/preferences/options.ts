// Opções das preferências de tema e cor de ação (SPEC-10). Os valores de cada cor ficam só
// no src/app/globals.css, nos blocos `[data-accent="<código>"]`.

export const THEMES = [
  { code: "dark", label: "Escuro" },
  { code: "light", label: "Claro" },
] as const;

export const ACCENTS = [
  { code: "green", label: "Verde" },
  { code: "blue", label: "Azul" },
  { code: "amber", label: "Âmbar" },
  { code: "violet", label: "Violeta" },
  { code: "cyan", label: "Ciano" },
] as const;

export type Theme = (typeof THEMES)[number]["code"];
export type Accent = (typeof ACCENTS)[number]["code"];

export const DEFAULT_THEME: Theme = "dark";
export const DEFAULT_ACCENT: Accent = "green";

export function isTheme(value: unknown): value is Theme {
  return THEMES.some((theme) => theme.code === value);
}

export function isAccent(value: unknown): value is Accent {
  return ACCENTS.some((accent) => accent.code === value);
}

// Cor de ação guardada: as cinco cores ou "Cor da identidade" (SPEC-63). O valor `identity`
// é aceito na leitura, mas ainda não entra no formulário de /settings: a opção chega com o
// seletor de identidades (#64).
export const IDENTITY_ACCENT = "identity";
export type AccentChoice = Accent | typeof IDENTITY_ACCENT;

export function isStoredAccent(value: unknown): value is AccentChoice {
  return value === IDENTITY_ACCENT || isAccent(value);
}

// Identidades visuais do Cabine v2 (SPEC-63, ADR 0008). Os tokens de cada uma ficam no
// src/app/globals.css, nos blocos `[data-identity="<código>"]`.
export const IDENTITIES = [
  { code: "precision", label: "Precision Instrument" },
  { code: "ambient", label: "Ambient Intelligence" },
  { code: "cockpit", label: "Personal Cockpit" },
] as const;

export type Identity = (typeof IDENTITIES)[number]["code"];

export const DEFAULT_IDENTITY: Identity = "cockpit";

export function isIdentity(value: unknown): value is Identity {
  return IDENTITIES.some((identity) => identity.code === value);
}
