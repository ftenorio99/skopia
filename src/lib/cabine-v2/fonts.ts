import {
  Barlow_Condensed,
  Caveat,
  Doto,
  DM_Sans,
  Geist,
  Geist_Mono,
  IBM_Plex_Mono,
  JetBrains_Mono,
  Orbitron,
  Share_Tech_Mono,
} from "next/font/google";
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

// Evangelion (SPEC-122): Share Tech Mono nas leituras (monoespaçada, logo tabular), Barlow Condensed
// nos rótulos e a Shippori Mincho B1 nos kanjis decorativos, as três fontes livres que o EVA-UI usa.
// A Shippori vai num subconjunto só com os kanjis das telas (src/components/eva/labels.ts):
// a fonte inteira do next/font/google poria mais de cem blocos @font-face no CSS de todos.
export const evaDisplay = Share_Tech_Mono({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  preload: false,
  variable: "--font-v2-eva",
});

export const evaLabel = Barlow_Condensed({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  preload: false,
  variable: "--font-eva-label",
});

const ShipporiMinchoEva = localFont({
  src: "./fonts/shippori-mincho-b1-800-eva.woff2",
  weight: "800",
  style: "normal",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-eva-kanji",
});

export const evaKanji = ShipporiMinchoEva;

// Sci-Fi (#130): IBM Plex Mono, a fonte do scificn/ui, no display (700) e nos rótulos (500).
// Monoespaçada, logo tabular. OFL.
export const scifiDisplay = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
  preload: false,
  variable: "--font-v2-scifi",
});

// Cosmic (#138): Orbitron, a fonte do Cosmic UI, no display (500) e nos rótulos (700). OFL. Não tem
// algarismos tabulares: todo numeral grande dela põe cada algarismo numa célula de largura fixa
// (CosmicDigits, src/components/cosmic/digits.tsx).
export const cosmicDisplay = Orbitron({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
  preload: false,
  variable: "--font-v2-cosmic",
});

// Glass (#140): Geist 600, no display e nos rótulos, perto da fonte do sistema que o shadcn-glass-ui usa. OFL.
export const glassDisplay = Geist({
  subsets: ["latin"],
  weight: "600",
  display: "swap",
  preload: false,
  variable: "--font-v2-glass",
});

// Neobrutal (#154): DM Sans, a fonte do neobrutalism-components, no peso de título dele. OFL. Não tem algarismos
// tabulares: os relógios põem cada um numa célula de largura fixa (src/components/neobrutal/digits.tsx).
export const neobrutalDisplay = DM_Sans({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  preload: false,
  variable: "--font-v2-neobrutal",
});

// Caderno (#164): Caveat 700, a manuscrita do sketchbook-ui, só em números, títulos e botões. OFL. Os algarismos não
// são todos da mesma largura: os relógios põem cada um numa célula fixa (src/components/sketch/digits.tsx).
export const sketchDisplay = Caveat({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  preload: false,
  variable: "--font-v2-sketch",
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
  evaDisplay.variable,
  evaLabel.variable,
  evaKanji.variable,
  scifiDisplay.variable,
  cosmicDisplay.variable,
  glassDisplay.variable,
  neobrutalDisplay.variable,
  sketchDisplay.variable,
].join(" ");
