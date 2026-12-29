// Desenhos das molduras do Cosmic UI (https://cosmic-ui.com/, em LICENSE.txt, nesta pasta). `BEVEL_BOX`,
// `BEVEL`, `SLANT` e `BRACKET` são os designs gratuitos `bevel-alert`, `bevel-button`, `slant-alert` e
// `bracket-button` da galeria do site, lidos em 2026-12-29. `HUD`, `TAB_FIRST`, `TAB_LAST` e `CHIP` são do
// Skopia: a galeria não tem moldura de painel, aba nem etiqueta com esses cortes. Mudança do Skopia: linha
// de 1 px, e não de 0,5 px, para o traço aparecer na tela do iPhone 8.
import type { Paths } from "@left4code/svg-renderer";

type Point = readonly [x: string, y: string];

// `layer` escolhe o par de cores `--cx-frame-<n>-stroke` e `--cx-frame-<n>-fill`.
function shape(layer: 1 | 2, points: readonly Point[], closed = true): Paths[number] {
  const [first] = points;
  const line = closed ? [...points, first] : points;
  return {
    style: {
      strokeWidth: "var(--cx-frame-width, 1)",
      stroke: `var(--cx-frame-${layer}-stroke)`,
      fill: closed ? `var(--cx-frame-${layer}-fill)` : "none",
    },
    path: line.map(
      ([x, y], index) => [index === 0 ? "M" : "L", x, y] as ["M" | "L", string, string],
    ),
  } as Paths[number];
}

// Quina cortada em dois cantos opostos: em cima à esquerda e embaixo à direita.
const bevel = (cut: string, inset = "0"): Point[] => {
  const far = inset === "0" ? "100%" : `100% - ${inset}`;
  return [
    [cut, inset],
    [far, inset],
    [far, `100% - ${cut}`],
    [`100% - ${cut}`, far],
    [inset, far],
    [inset, cut],
  ];
};

export const BEVEL_BOX: Paths = [shape(1, bevel("12")), shape(2, bevel("13.66", "4"))];
export const BEVEL: Paths = [shape(1, bevel("10")), shape(2, bevel("11.25", "3"))];
// Caixa do `checkbox` do repositório, sem corte.
export const BOX: Paths = [
  shape(1, [
    ["0", "0"],
    ["100%", "0"],
    ["100%", "100%"],
    ["0", "100%"],
  ]),
];
export const CHIP: Paths = [shape(1, bevel("5"))];

export const SLANT: Paths = [
  shape(1, [
    ["17", "0"],
    ["100%", "0"],
    ["100% - 10", "100%"],
    ["7", "100%"],
  ]),
  shape(2, [
    ["10", "0"],
    ["14", "0"],
    ["4", "100%"],
    ["0", "100%"],
  ]),
];

export const BRACKET: Paths = [
  shape(1, [
    ["4", "4"],
    ["100% - 4", "4"],
    ["100% - 4", "100% - 4"],
    ["4", "100% - 4"],
  ]),
  shape(
    2,
    [
      ["0", "8"],
      ["0", "0"],
      ["8", "0"],
    ],
    false,
  ),
  shape(
    2,
    [
      ["100% - 8", "0"],
      ["100%", "0"],
      ["100%", "8"],
    ],
    false,
  ),
  shape(
    2,
    [
      ["100%", "100% - 8"],
      ["100%", "100%"],
      ["100% - 8", "100%"],
    ],
    false,
  ),
  shape(
    2,
    [
      ["8", "100%"],
      ["0", "100%"],
      ["0", "100% - 8"],
    ],
    false,
  ),
];

export const TAB_FIRST: Paths = [
  shape(1, [
    ["10", "0"],
    ["100%", "0"],
    ["100% - 10", "100%"],
    ["0", "100%"],
    ["0", "10"],
  ]),
];
export const TAB_LAST: Paths = [
  shape(1, [
    ["10", "0"],
    ["100%", "0"],
    ["100%", "100% - 10"],
    ["100% - 10", "100%"],
    ["0", "100%"],
  ]),
];

// Luzes da base: três paralelogramos de 10 px, a partir de 22 px à esquerda do centro.
const light = (index: number): Paths[number] => {
  const x = (offset: number) => `50% + ${index * 16 + offset} - 22`;
  return shape(2, [
    [x(4), "100% - 3"],
    [x(14), "100% - 3"],
    [x(10), "100% + 2"],
    [x(0), "100% + 2"],
  ]);
};

// Moldura do relógio e do contador: encaixes nas laterais, um recuo embaixo e três luzes.
export const HUD: Paths = [
  shape(1, [
    ["14", "0"],
    ["100% - 14", "0"],
    ["100%", "14"],
    ["100%", "28%"],
    ["100% - 8", "28% + 8"],
    ["100% - 8", "70%"],
    ["100%", "70% + 8"],
    ["100%", "100% - 14"],
    ["100% - 14", "100%"],
    ["62%", "100%"],
    ["62% - 8", "100% - 6"],
    ["38%", "100% - 6"],
    ["38% - 8", "100%"],
    ["14", "100%"],
    ["0", "100% - 14"],
    ["0", "70% + 8"],
    ["8", "70%"],
    ["8", "28% + 8"],
    ["0", "28%"],
    ["0", "14"],
  ]),
  light(0),
  light(1),
  light(2),
];
