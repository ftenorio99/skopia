import { Doto, Geist, Geist_Mono, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";

// Fontes display do Cabine v2 (SPEC-63, docs/design.md "Cabine v2"): uma por identidade. Desde a
// SPEC-65 ficam no layout raiz, como o ADR 0008 previa para a primeira tela compartilhada no v2.
// Todas com `preload: false`: cada bloco [data-identity] do src/app/globals.css só cita a própria
// família, e o navegador só baixa uma fonte quando renderiza texto com ela. Assim o `/` recebe só
// a fonte da identidade ativa. Cada `variable` alimenta o --v2-font-display da identidade.
// JetBrains Mono no lugar da Barlow Semi Condensed da SPEC-63, pelo plano B da spec (troca só a
// fonte desta identidade, entre as alternativas listadas): a Barlow não tem algarismos
// tabulares (o CA15 mediu 00:00 com 147 px e 11:11 com 143 px), nem a Chakra Petch (165 × 101).
// A monoespaçada é tabular por construção.
export const precisionDisplay = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["700"],
  display: "swap",
  preload: false,
  variable: "--font-v2-precision",
});

export const ambientDisplay = Geist({
  subsets: ["latin"],
  weight: "200",
  display: "swap",
  preload: false,
  variable: "--font-v2-ambient",
});

// Instância estática da Newsreader (`opsz` 60, `wght` 300, subconjunto `latin`), auto-hospedada
// com a licença OFL ao lado (SPEC-65). A variável do next/font/google tinha 128,8 KB; esta tem
// 23 KB. O next/font/google recusa `axes` com peso fixo, e o `opsz` padrão é o desenho de texto,
// pior no relógio grande. O next/font/local dá à família o nome da constante: por isso ela se
// chama `Newsreader`, e a família no CSS também.
const Newsreader = localFont({
  src: "./fonts/newsreader-opsz60-wght300-latin.woff2",
  weight: "300",
  style: "normal",
  display: "swap",
  preload: false,
  variable: "--font-v2-cockpit",
});

export const cockpitDisplay = Newsreader;

// Identidades da SPEC-101. Relay: Geist Mono, a fonte do visor OLED do Relay, tabular por
// construção. Estação: Geist 200, o numeral grande e fino do Frame 2 (o mesmo peso do Ambient: a
// instância 300 media algarismos proporcionais no Chromium do CI).
// Groove: Doto, matriz de pontos monoespaçada como os numerais do Frame 3. Todas OFL.
export const relayDisplay = Geist_Mono({
  subsets: ["latin"],
  weight: "500",
  display: "swap",
  preload: false,
  variable: "--font-v2-relay",
});

export const stationDisplay = Geist({
  subsets: ["latin"],
  weight: "200",
  display: "swap",
  preload: false,
  variable: "--font-v2-station",
});

export const grooveDisplay = Doto({
  subsets: ["latin"],
  weight: "600",
  display: "swap",
  preload: false,
  variable: "--font-v2-groove",
});

// Focus Dock (SPEC-103): a JetBrains Mono extralight dos números grandes do painel antigo, numa
// variável própria (a Precision segue com a 700). Monoespaçada, logo tabular.
export const dockDisplay = JetBrains_Mono({
  subsets: ["latin"],
  weight: "200",
  display: "swap",
  preload: false,
  variable: "--font-v2-dock",
});

// Classes que declaram as variáveis de todas as identidades: aplicadas ao <html> no layout raiz.
export const DISPLAY_FONT_VARIABLES = [
  precisionDisplay.variable,
  ambientDisplay.variable,
  cockpitDisplay.variable,
  relayDisplay.variable,
  stationDisplay.variable,
  grooveDisplay.variable,
  dockDisplay.variable,
].join(" ");
