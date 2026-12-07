import { Geist, JetBrains_Mono, Newsreader } from "next/font/google";

// Fontes display do Cabine v2 (SPEC-63, docs/design.md "Cabine v2"): uma por identidade. Ficam
// fora do layout raiz e são importadas só pelas rotas que já adotaram o v2, para as telas
// atuais não baixarem estas famílias (ADR 0008). Cada `variable` alimenta o --v2-font-display
// da identidade no src/app/globals.css.
// JetBrains Mono no lugar da Barlow Semi Condensed da SPEC-63, pelo plano B da spec (troca só a
// fonte desta identidade, entre as alternativas listadas): a Barlow não tem algarismos
// tabulares (o CA15 mediu 00:00 com 147 px e 11:11 com 143 px), nem a Chakra Petch (165 × 101).
// A monoespaçada é tabular por construção.
export const precisionDisplay = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["700"],
  display: "swap",
  variable: "--font-v2-precision",
});

export const ambientDisplay = Geist({
  subsets: ["latin"],
  weight: "200",
  display: "swap",
  variable: "--font-v2-ambient",
});

// O eixo óptico (`opsz`) só vem com o peso variável: o next/font recusa `axes` com peso fixo.
// O peso 300 sai do --v2-display-weight, e o navegador ajusta o `opsz` pelo tamanho.
export const cockpitDisplay = Newsreader({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz"],
  display: "swap",
  variable: "--font-v2-cockpit",
});

// Classes que declaram as três variáveis: aplique no contêiner que mostra conteúdo do v2.
export const DISPLAY_FONT_VARIABLES = [
  precisionDisplay.variable,
  ambientDisplay.variable,
  cockpitDisplay.variable,
].join(" ");
