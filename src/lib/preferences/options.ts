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

// Cor de ação guardada: as cinco cores ou "Cor da identidade" (SPEC-63). Desde a SPEC-64, o
// formulário de /settings oferece as seis, com "Cor da identidade" em primeiro.
export const IDENTITY_ACCENT = "identity";
export type AccentChoice = Accent | typeof IDENTITY_ACCENT;

export const ACCENT_CHOICES = [
  { code: IDENTITY_ACCENT, label: "Cor da identidade" },
  ...ACCENTS,
] as const;

export function isAccentChoice(value: unknown): value is AccentChoice {
  return value === IDENTITY_ACCENT || isAccent(value);
}

// Identidades visuais do Cabine v2 (SPEC-63, ADR 0008; as três últimas, SPEC-101). Os tokens de cada uma ficam no
// src/app/globals.css, nos blocos `[data-identity="<código>"]`.
export const IDENTITIES = [
  { code: "precision", label: "Precision Instrument", description: "Técnica e industrial" },
  { code: "ambient", label: "Ambient Intelligence", description: "Contemplativa e imersiva" },
  { code: "cockpit", label: "Personal Cockpit", description: "Editorial e contemporânea" },
  // Inspiradas nos design systems Relay, Frame 2 e Frame 3 do Pencil (SPEC-101), recriadas com
  // tokens próprios, sem nenhum arquivo do Pencil.
  { code: "relay", label: "Relay", description: "Hardware tátil" },
  { code: "station", label: "Estação", description: "Escura, com sinal amarelo" },
  { code: "groove", label: "Groove", description: "Monocromo, com sinal vermelho" },
  // Portada do design system do Focus Dock, o painel que o Skopia substitui (SPEC-103).
  { code: "dock", label: "Focus Dock", description: "Neutro e discreto" },
  // Com os componentes do Evangelion UI (ff.bio, MIT) em src/components/evangelion/ (SPEC-122, ADR 0009).
  { code: "eva", label: "Evangelion", description: "Console de comando" },
  // Com os componentes do scificn/ui em src/components/scificn/ (#130, ADR 0009).
  { code: "scifi", label: "Sci-Fi", description: "Terminal de fósforo" },
  // Com os componentes do Cosmic UI (cosmic-ui.com, MIT) em src/components/cosmic-ui/ (#138, ADR 0009).
  { code: "cosmic", label: "Cosmic", description: "Painel de HUD" },
  // Com os componentes do shadcn-glass-ui (Apache 2.0) em src/components/glass-ui/ (#140, ADR 0009).
  { code: "glass", label: "Glass", description: "Vidro translúcido" },
  // Com os componentes do neobrutalism-components (MIT) em src/components/neobrutalism/ (#154, ADR 0009).
  { code: "neobrutal", label: "Neobrutal", description: "Contorno grosso e cor chapada" },
  // Com os componentes do sketchbook-ui (MIT) em src/components/sketchbook-ui/ (#164, ADR 0009). São dois códigos e um
  // cartão só em /settings: o segundo é o papel "Quadro de escola".
  { code: "sketch", label: "Caderno", description: "Papel e traço à mão" },
  { code: "sketch-board", label: "Caderno, quadro", description: "Giz no quadro de escola" },
] as const;

export type Identity = (typeof IDENTITIES)[number]["code"];

// Papéis do Caderno (#164), no lugar de Escuro e Claro em /settings. Cada um é uma identidade com um tema.
export const SKETCH_PAPERS = [
  { code: "white", label: "Branco", identity: "sketch", theme: "light" },
  { code: "graphite", label: "Grafite", identity: "sketch", theme: "dark" },
  { code: "board", label: "Quadro de escola", identity: "sketch-board", theme: "dark" },
] as const satisfies readonly { code: string; label: string; identity: Identity; theme: Theme }[];

export function isSketch(identity: Identity): boolean {
  return identity === "sketch" || identity === "sketch-board";
}

// Papel em vigor. No tema claro, os dois códigos são o Branco.
export function sketchPaper(identity: Identity, theme: Theme) {
  return (
    SKETCH_PAPERS.find((paper) => paper.identity === identity && paper.theme === theme) ??
    SKETCH_PAPERS[0]
  );
}

// Código do Caderno para quem chega de outra identidade: o escuro cai no Quadro de escola.
export function sketchIdentityFor(theme: Theme): Identity {
  return theme === "dark" ? "sketch-board" : "sketch";
}

export const DEFAULT_IDENTITY: Identity = "cockpit";

export function isIdentity(value: unknown): value is Identity {
  return IDENTITIES.some((identity) => identity.code === value);
}
