// Tokens do Cabine v2 (SPEC-63, ADR 0008), espelhados de src/app/globals.css para a página de
// amostra (/cabine-v2) mostrar nome e valor. Não é uma segunda fonte de valores: o teste
// src/app/globals.test.ts falha se esta lista divergir do CSS.
import type { AccentChoice, Identity, Theme } from "@/lib/preferences/options";

// Tokens de cor de cada paleta, na ordem em que a amostra os mostra.
export const COLOR_TOKENS = [
  "canvas",
  "surface",
  "surface-raised",
  "control",
  "border",
  "foreground",
  "muted",
  "accent",
  "on-accent",
  "danger",
  "on-danger",
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];

export type Palette = Record<ColorToken, string> & {
  // Cor mais extrema do fundo atmosférico (SPEC-64). Fica fora de COLOR_TOKENS: não é cor de
  // componente, só o limite do --v2-backdrop, e entra no teste de contraste.
  atmosphere: string;
  "radius-card": string;
  "radius-control": string;
  "display-weight": string;
  "display-tracking": string;
};

export const PALETTES: Record<Identity, Record<Theme, Palette>> = {
  precision: {
    dark: {
      canvas: "oklch(0.145 0.002 60)",
      surface: "oklch(0.195 0.003 60)",
      "surface-raised": "oklch(0.235 0.004 60)",
      control: "oklch(0.275 0.005 60)",
      border: "oklch(0.39 0.006 60)",
      foreground: "oklch(0.962 0.006 270)",
      muted: "oklch(0.79 0.004 60)",
      accent: "oklch(0.76 0.165 58)",
      "on-accent": "oklch(0.17 0.02 58)",
      danger: "oklch(0.68 0.19 25)",
      "on-danger": "oklch(0.17 0.02 25)",
      atmosphere: "oklch(0.205 0.004 60)",
      "radius-card": "5px",
      "radius-control": "4px",
      "display-weight": "700",
      "display-tracking": "0",
    },
    light: {
      canvas: "oklch(0.955 0.004 80)",
      surface: "oklch(0.985 0.002 80)",
      "surface-raised": "oklch(1 0 0)",
      control: "oklch(0.915 0.005 80)",
      border: "oklch(0.82 0.006 80)",
      foreground: "oklch(0.2 0.004 60)",
      muted: "oklch(0.44 0.006 60)",
      accent: "oklch(0.53 0.14 50)",
      "on-accent": "oklch(0.99 0.003 80)",
      danger: "oklch(0.5 0.18 28)",
      "on-danger": "oklch(0.99 0.003 80)",
      atmosphere: "oklch(0.985 0.003 80)",
      "radius-card": "5px",
      "radius-control": "4px",
      "display-weight": "700",
      "display-tracking": "0",
    },
  },
  ambient: {
    dark: {
      canvas: "oklch(0.19 0.035 290)",
      surface: "oklch(0.28 0.04 294 / 0.8)",
      "surface-raised": "oklch(0.33 0.042 300 / 0.85)",
      control: "oklch(0.35 0.045 300)",
      border: "oklch(0.47 0.05 326)",
      foreground: "oklch(0.962 0.008 280)",
      muted: "oklch(0.87 0.03 314)",
      accent: "oklch(0.84 0.075 52)",
      "on-accent": "oklch(0.2 0.04 290)",
      danger: "oklch(0.74 0.15 22)",
      "on-danger": "oklch(0.2 0.04 290)",
      atmosphere: "oklch(0.245 0.055 322)",
      "radius-card": "24px",
      "radius-control": "16px",
      "display-weight": "200",
      "display-tracking": "-0.01em",
    },
    light: {
      canvas: "oklch(0.95 0.018 300)",
      surface: "oklch(0.99 0.004 300 / 0.75)",
      "surface-raised": "oklch(1 0 0 / 0.85)",
      control: "oklch(0.91 0.025 300)",
      border: "oklch(0.82 0.03 310)",
      foreground: "oklch(0.24 0.04 290)",
      muted: "oklch(0.45 0.04 300)",
      accent: "oklch(0.52 0.12 40)",
      "on-accent": "oklch(0.99 0.004 300)",
      danger: "oklch(0.5 0.18 25)",
      "on-danger": "oklch(0.99 0.004 300)",
      atmosphere: "oklch(0.975 0.012 60)",
      "radius-card": "24px",
      "radius-control": "16px",
      "display-weight": "200",
      "display-tracking": "-0.01em",
    },
  },
  cockpit: {
    dark: {
      canvas: "oklch(0.165 0.018 268)",
      surface: "oklch(0.23 0.028 266)",
      "surface-raised": "oklch(0.27 0.032 266)",
      control: "oklch(0.31 0.036 268)",
      border: "oklch(0.36 0.038 268)",
      foreground: "oklch(0.962 0.008 279)",
      muted: "oklch(0.82 0.028 268)",
      accent: "oklch(0.76 0.125 282)",
      "on-accent": "oklch(0.18 0.03 280)",
      danger: "oklch(0.7 0.18 22)",
      "on-danger": "oklch(0.18 0.03 280)",
      atmosphere: "oklch(0.235 0.04 272)",
      "radius-card": "18px",
      "radius-control": "12px",
      "display-weight": "300",
      "display-tracking": "-0.01em",
    },
    light: {
      canvas: "oklch(0.965 0.006 265)",
      surface: "oklch(0.99 0.004 265)",
      "surface-raised": "oklch(1 0 0)",
      control: "oklch(0.925 0.012 265)",
      border: "oklch(0.85 0.016 266)",
      foreground: "oklch(0.22 0.03 266)",
      muted: "oklch(0.45 0.03 266)",
      accent: "oklch(0.5 0.16 280)",
      "on-accent": "oklch(0.99 0.004 265)",
      danger: "oklch(0.5 0.18 25)",
      "on-danger": "oklch(0.99 0.004 265)",
      atmosphere: "oklch(0.99 0.004 265)",
      "radius-card": "18px",
      "radius-control": "12px",
      "display-weight": "300",
      "display-tracking": "-0.01em",
    },
  },
  relay: {
    dark: {
      canvas: "oklch(0.2 0.004 240)",
      surface: "oklch(0.245 0.005 240)",
      "surface-raised": "oklch(0.285 0.006 240)",
      control: "oklch(0.32 0.006 240)",
      border: "oklch(0.42 0.006 240)",
      foreground: "oklch(0.973 0.001 106)",
      muted: "oklch(0.8 0.004 240)",
      accent: "oklch(0.72 0.165 38)",
      "on-accent": "oklch(0.17 0.006 240)",
      danger: "oklch(0.72 0.17 22)",
      "on-danger": "oklch(0.17 0.006 240)",
      atmosphere: "oklch(0.235 0.006 240)",
      "radius-card": "20px",
      "radius-control": "12px",
      "display-weight": "500",
      "display-tracking": "0",
    },
    light: {
      canvas: "oklch(0.95 0.002 128)",
      surface: "oklch(0.973 0.001 106)",
      "surface-raised": "oklch(0.99 0.001 106)",
      control: "oklch(0.895 0.003 128)",
      border: "oklch(0.8 0.004 128)",
      foreground: "oklch(0.2 0.006 240)",
      muted: "oklch(0.43 0.006 240)",
      accent: "oklch(0.52 0.16 36)",
      "on-accent": "oklch(0.99 0.001 106)",
      danger: "oklch(0.5 0.18 25)",
      "on-danger": "oklch(0.99 0.001 106)",
      atmosphere: "oklch(0.94 0.003 128)",
      "radius-card": "20px",
      "radius-control": "12px",
      "display-weight": "500",
      "display-tracking": "0",
    },
  },
  station: {
    dark: {
      canvas: "oklch(0.177 0.003 248)",
      surface: "oklch(0.242 0.004 229)",
      "surface-raised": "oklch(0.291 0.003 229)",
      control: "oklch(0.32 0.003 229)",
      border: "oklch(0.4 0.003 229)",
      foreground: "oklch(0.981 0.004 106)",
      muted: "oklch(0.8 0.003 229)",
      accent: "oklch(0.898 0.174 96.5)",
      "on-accent": "oklch(0.177 0.003 248)",
      danger: "oklch(0.72 0.17 25)",
      "on-danger": "oklch(0.177 0.003 248)",
      atmosphere: "oklch(0.215 0.004 240)",
      "radius-card": "24px",
      "radius-control": "22px",
      "display-weight": "300",
      "display-tracking": "-0.02em",
    },
    light: {
      canvas: "oklch(0.981 0.004 106)",
      surface: "oklch(0.995 0.002 106)",
      "surface-raised": "oklch(1 0 0)",
      control: "oklch(0.93 0.005 106)",
      border: "oklch(0.85 0.005 106)",
      foreground: "oklch(0.177 0.003 248)",
      muted: "oklch(0.44 0.003 229)",
      accent: "oklch(0.52 0.105 85)",
      "on-accent": "oklch(0.99 0.003 106)",
      danger: "oklch(0.5 0.18 25)",
      "on-danger": "oklch(0.99 0.003 106)",
      atmosphere: "oklch(0.955 0.03 96)",
      "radius-card": "24px",
      "radius-control": "22px",
      "display-weight": "300",
      "display-tracking": "-0.02em",
    },
  },
  groove: {
    dark: {
      canvas: "oklch(0.153 0.002 197)",
      surface: "oklch(0.2 0.002 197)",
      "surface-raised": "oklch(0.24 0.002 197)",
      control: "oklch(0.27 0.002 197)",
      border: "oklch(0.37 0.002 197)",
      foreground: "oklch(0.98 0 0)",
      muted: "oklch(0.79 0.002 197)",
      accent: "oklch(0.68 0.2 29)",
      "on-accent": "oklch(0.13 0.002 197)",
      danger: "oklch(0.72 0.17 22)",
      "on-danger": "oklch(0.13 0.002 197)",
      atmosphere: "oklch(0.185 0.002 197)",
      "radius-card": "24px",
      "radius-control": "22px",
      "display-weight": "600",
      "display-tracking": "0",
    },
    light: {
      canvas: "oklch(0.963 0.003 229)",
      surface: "oklch(0.99 0.002 229)",
      "surface-raised": "oklch(1 0 0)",
      control: "oklch(0.92 0.003 229)",
      border: "oklch(0.84 0.002 197)",
      foreground: "oklch(0.181 0.002 197)",
      muted: "oklch(0.44 0.002 197)",
      accent: "oklch(0.52 0.19 29)",
      "on-accent": "oklch(0.99 0.002 229)",
      danger: "oklch(0.48 0.17 25)",
      "on-danger": "oklch(0.99 0.002 229)",
      atmosphere: "oklch(0.94 0.003 229)",
      "radius-card": "24px",
      "radius-control": "22px",
      "display-weight": "600",
      "display-tracking": "0",
    },
  },
};

type ExplicitAccent = Exclude<AccentChoice, "identity">;

// Cores de ação explícitas no Cabine v2: os mesmos pares do v1 (SPEC-10) em OKLCH, por tema,
// valendo nas três identidades, com o texto sobre o acento de cada tema.
export const EXPLICIT_ACCENTS: Record<
  Theme,
  Record<ExplicitAccent, { accent: string; "on-accent": string }>
> = {
  dark: {
    green: { accent: "oklch(0.725 0.184 153.7)", "on-accent": "oklch(0.17 0 0)" },
    blue: { accent: "oklch(0.698 0.159 258.4)", "on-accent": "oklch(0.17 0 0)" },
    amber: { accent: "oklch(0.763 0.155 77.3)", "on-accent": "oklch(0.17 0 0)" },
    violet: { accent: "oklch(0.713 0.166 293.7)", "on-accent": "oklch(0.17 0 0)" },
    cyan: { accent: "oklch(0.739 0.123 210.5)", "on-accent": "oklch(0.17 0 0)" },
  },
  light: {
    green: { accent: "oklch(0.507 0.136 151.3)", "on-accent": "oklch(0.99 0 0)" },
    blue: { accent: "oklch(0.505 0.171 259.6)", "on-accent": "oklch(0.99 0 0)" },
    amber: { accent: "oklch(0.494 0.109 66.9)", "on-accent": "oklch(0.99 0 0)" },
    violet: { accent: "oklch(0.496 0.195 293.1)", "on-accent": "oklch(0.99 0 0)" },
    cyan: { accent: "oklch(0.492 0.087 215.3)", "on-accent": "oklch(0.99 0 0)" },
  },
};

// Escada do modo noturno por identidade (SPEC-72), igual nos dois temas. Espelho do
// src/app/globals.css para o design system gerado (SPEC-93); o globals.test.ts compara os dois.
export const NIGHT_TOKENS: Record<
  Identity,
  { "night-canvas": string; "night-foreground": string; "night-muted": string }
> = {
  precision: {
    "night-canvas": "#000000",
    "night-foreground": "oklch(0.64 0.012 60)",
    "night-muted": "oklch(0.575 0.01 60)",
  },
  ambient: {
    "night-canvas": "#000000",
    "night-foreground": "oklch(0.64 0.03 50)",
    "night-muted": "oklch(0.575 0.026 50)",
  },
  cockpit: {
    "night-canvas": "#000000",
    "night-foreground": "oklch(0.64 0.03 282)",
    "night-muted": "oklch(0.575 0.026 282)",
  },
  relay: {
    "night-canvas": "#000000",
    "night-foreground": "oklch(0.64 0.03 38)",
    "night-muted": "oklch(0.575 0.026 38)",
  },
  station: {
    "night-canvas": "#000000",
    "night-foreground": "oklch(0.64 0.03 96)",
    "night-muted": "oklch(0.575 0.026 96)",
  },
  groove: {
    "night-canvas": "#000000",
    "night-foreground": "oklch(0.64 0.03 29)",
    "night-muted": "oklch(0.575 0.026 29)",
  },
};
