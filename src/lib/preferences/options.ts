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
