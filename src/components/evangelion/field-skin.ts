// Copiado do Evangelion UI (https://www.ff.bio/ui/evangelion), arquivo `theme.tsx`, licença MIT (LICENSE.txt
// nesta pasta). Mudanças do Skopia: só o tipo das cores do Hex Field, com as cores do Skopia, contidas para o relógio passar 4,5:1 sobre
// qualquer uma delas (CA16 da SPEC-122, conferido em field-skin.test.ts). As originais são do tema Original do kit.
import type { Theme } from "@/lib/preferences/options";

export type FieldSkin = {
  bg: [string, string, string];
  wire: [string, string, string, string];
  wireWidth: number;
  wireAlpha: number;
  /** hot, mid, low cell fills */
  operation: [string, string, string];
  breach: [string, string, string];
  /** r, g, b of the additive bloom, and its peak alpha */
  bloomOperation: [string, number];
  bloomBreach: [string, number];
  rulerWidth: number;
  rulerAlpha: number;
  grille: [number, number];
};

export const FIELD_SKINS: Record<Theme, FieldSkin> = {
  dark: {
    bg: ["#08051a", "#04080b", "#051408"],
    wire: ["#272f8c", "#144161", "#104832", "#11481e"],
    wireWidth: 1.05,
    wireAlpha: 0.72,
    operation: ["#62220e", "#4a1a0e", "#2c100a"],
    breach: ["#6c1412", "#4e1010", "#2c0b0b"],
    bloomOperation: ["244, 108, 42", 0],
    bloomBreach: ["235, 42, 34", 0],
    rulerWidth: 1.5,
    rulerAlpha: 0.92,
    grille: [0.2, 0.1],
  },
  light: {
    bg: ["#f3ecf0", "#f7f1e7", "#eff1e2"],
    wire: ["#d4d3eb", "#c8d7e2", "#c1dacd", "#c1dcbf"],
    wireWidth: 1.05,
    wireAlpha: 0.72,
    operation: ["#f5d3b0", "#f6dfc6", "#f7e9d8"],
    breach: ["#f5cfc6", "#f6dcd4", "#f7e7e0"],
    bloomOperation: ["244, 108, 42", 0],
    bloomBreach: ["235, 42, 34", 0],
    rulerWidth: 1.5,
    rulerAlpha: 0.92,
    grille: [0, 0],
  },
};
