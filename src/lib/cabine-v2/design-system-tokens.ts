// Tokens do design system "Skopia Cabine" (ferramenta de design do Claude), gerados a partir do
// código (SPEC-93, item 9). O código é a fonte da verdade: `make ds-tokens` grava o resultado em
// docs/design-system/tokens.json, e o design system é republicado a partir desse arquivo.
// As cores vêm de tokens.ts, que o src/app/globals.test.ts garante iguais ao globals.css.
import type { Identity, Theme } from "@/lib/preferences/options";

import { NIGHT_TOKENS, PALETTES } from "./tokens";

// Ordem dos temas no design system: cockpit primeiro, por ser a identidade padrão.
const IDENTITY_ORDER: readonly Identity[] = [
  "cockpit",
  "precision",
  "ambient",
  "relay",
  "station",
  "groove",
  "dock",
  "eva",
  "scifi",
  "cosmic",
  "glass",
  "neobrutal",
  "sketch",
  "sketch-board",
];
const THEME_ORDER: readonly Theme[] = ["dark", "light"];
const IDENTITY_NAMES: Record<Identity, string> = {
  cockpit: "Cockpit",
  precision: "Precision",
  ambient: "Ambient",
  relay: "Relay",
  station: "Estação",
  groove: "Groove",
  dock: "Focus Dock",
  eva: "Evangelion",
  scifi: "Sci-Fi",
  cosmic: "Cosmic",
  glass: "Glass",
  neobrutal: "Neobrutal",
  sketch: "Caderno",
  "sketch-board": "Caderno, quadro",
};
const THEME_NAMES: Record<Theme, { id: string; name: string }> = {
  dark: { id: "escuro", name: "escuro" },
  light: { id: "claro", name: "claro" },
};

type PaletteColor =
  | "canvas"
  | "atmosphere"
  | "surface"
  | "surface-raised"
  | "control"
  | "border"
  | "foreground"
  | "muted"
  | "accent"
  | "on-accent"
  | "danger"
  | "on-danger";
type NightColor = "night-canvas" | "night-foreground" | "night-muted";

// Os 15 tokens de cor, na ordem do design system, com o uso de cada um (docs/design.md).
const COLOR_USAGE: [PaletteColor | NightColor, string][] = [
  ["canvas", "Fundo dominante, sólido. Base de toda tela."],
  [
    "atmosphere",
    "Cor extrema do fundo atmosférico (gradiente estático entre canvas e atmosphere). Só decoração; texto v2 tem ≥ 4,5:1 sobre ela.",
  ],
  ["surface", "Cartão ou módulo. Translúcida no ambient."],
  [
    "surface-raised",
    "Camada acima do cartão: item atual do trilho, linha 'Hoje', hover com mouse.",
  ],
  ["control", "Fundo de controle: botão secundário, aba inativa, campo."],
  ["border", "Fio decorativo e trilha de barras. Nunca é o único meio de identificar um controle."],
  ["foreground", "Texto principal e números de herói sobre canvas, atmosphere e superfícies."],
  ["muted", "Texto secundário, rótulos e ícones inativos do trilho."],
  [
    "accent",
    "Acento da identidade: estado ativo, ação principal, 'em andamento', anel de foco (3 px, afastado 2 px).",
  ],
  ["on-accent", "Texto e ícone sobre accent."],
  [
    "danger",
    "Erro, ação destrutiva, categorias críticas da Atenção e tarefas atrasadas. Sempre com rótulo escrito ou forma.",
  ],
  ["on-danger", "Texto sobre danger (selo numérico do trilho)."],
  ["night-canvas", "Modo noturno: sempre preto, também no tema claro."],
  ["night-foreground", "Modo noturno: relógio. Teto de luminância #8f8f8f; ≥ 4,5:1 sobre o preto."],
  ["night-muted", "Modo noturno: data, clima e o link Configurações."],
];

// Famílias de src/lib/cabine-v2/fonts.ts e do layout raiz (next/font não roda fora do Next).
const FAMILIES = {
  sans: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
  mono: '"Atkinson Hyperlegible Mono", ui-monospace, monospace',
  "display-cockpit": "Newsreader, Georgia, serif",
  "display-precision": '"JetBrains Mono", ui-monospace, monospace',
  "display-ambient": "Geist, system-ui, sans-serif",
};

// Tamanhos do HeroNumeral (src/components/ui/hero-numeral.tsx).
const HERO = [
  [
    "hero-xl",
    "124px",
    "14:32",
    "Um por tela: relógio do Hoje, temperatura do Clima. Lido a 1,5 m.",
  ],
  [
    "hero-l",
    "88px",
    "28°",
    "Herói de painel com coluna de apoio: total de Atenção, pendentes de Tarefas.",
  ],
  ["hero-m", "56px", "18:42", "Contador dentro do anel, dia da Agenda."],
  ["hero-s", "32px", "em 28 min", "Contagem do próximo compromisso; título da faixa no Spotify."],
] as const;

function themeId(identity: Identity, theme: Theme) {
  return `${identity}-${THEME_NAMES[theme].id}`;
}

function colorValue(identity: Identity, theme: Theme, name: PaletteColor | NightColor) {
  if (name.startsWith("night-")) return NIGHT_TOKENS[identity][name as NightColor];
  return PALETTES[identity][theme][name as PaletteColor];
}

export function buildDesignSystemTokens() {
  const themes = IDENTITY_ORDER.flatMap((identity) =>
    THEME_ORDER.map((theme) => ({ identity, theme })),
  );
  const cockpit = PALETTES.cockpit.dark;
  return {
    name: "Skopia Cabine",
    version: 1,
    meta: {
      source:
        "github.com/ftenorio99/skopia · gerado por `make ds-tokens` a partir de src/lib/cabine-v2/tokens.ts (espelho testado do src/app/globals.css). Não editar à mão.",
    },
    color: {
      themes: themes.map(({ identity, theme }) => ({
        id: themeId(identity, theme),
        name: `${IDENTITY_NAMES[identity]} · ${THEME_NAMES[theme].name}`,
      })),
      tokens: COLOR_USAGE.map(([name, usage]) => ({
        name,
        value: Object.fromEntries(
          themes.map(({ identity, theme }) => [
            themeId(identity, theme),
            colorValue(identity, theme, name),
          ]),
        ),
        usage,
      })),
    },
    type: {
      fonts: [],
      families: FAMILIES,
      groups: [
        {
          name: "Herói (display da identidade)",
          family: "display-cockpit",
          styles: HERO.map(([name, fontSize, sample, usage]) => ({
            name,
            fontSize,
            lineHeight: 1,
            fontWeight: Number(cockpit["display-weight"]),
            letterSpacing: cockpit["display-tracking"],
            sample,
            usage,
          })),
        },
        {
          name: "Texto",
          family: "sans",
          styles: [
            {
              name: "title",
              fontSize: "17px",
              lineHeight: "22px",
              fontWeight: 600,
              sample: "Alinhamento com equipe",
              usage: "Título de item lido de longe (próximo evento, item de Atenção).",
            },
            {
              name: "panel-title",
              fontSize: "15px",
              lineHeight: "20px",
              fontWeight: 600,
              sample: "Agenda",
              usage:
                "Título do painel no cabeçalho de 40 px (caixa alta e Atkinson Mono no precision).",
            },
            {
              name: "body",
              fontSize: "15px",
              lineHeight: "20px",
              fontWeight: 400,
              sample: "Revisar spec da Central",
              usage: "Linha de lista. Piso de leitura à distância na Cabine v3.",
            },
            {
              name: "brand",
              fontSize: "13px",
              lineHeight: "16px",
              fontWeight: 600,
              sample: "skopia",
              usage: "Marca no cabeçalho, em muted.",
            },
            {
              name: "caption",
              fontSize: "12px",
              lineHeight: "16px",
              fontWeight: 400,
              sample: "Atualizado agora",
              usage: "Estado da fonte, metadados. Menor tamanho permitido.",
            },
          ],
        },
      ],
    },
    spacing: {
      tokens: [
        { name: "space-1", value: "4px", usage: "Entre ícone e texto colados." },
        {
          name: "space-2",
          value: "8px",
          usage: "Entre linhas de lista; respiro entre trilho e painel.",
        },
        { name: "space-3", value: "12px", usage: "Recuo interno de item." },
        {
          name: "space-4",
          value: "16px",
          usage: "Entre colunas de um painel; margem direita do shell.",
        },
        { name: "space-5", value: "24px", usage: "Entre colunas no ambient; respiro do herói." },
      ],
    },
    radius: {
      tokens: IDENTITY_ORDER.flatMap((identity) => [
        {
          name: `radius-card-${identity}`,
          value: PALETTES[identity].dark["radius-card"],
          usage: `Cartão no ${identity}.`,
        },
        {
          name: `radius-control-${identity}`,
          value: PALETTES[identity].dark["radius-control"],
          usage: `Controle no ${identity}.`,
        },
      ]),
    },
    size: {
      note: "Medidas de estrutura da Cabine v3 (SPEC-93) para 667 × 375.",
      tokens: [
        { name: "target-min", value: "44px", usage: "Alvo mínimo de toque." },
        {
          name: "rail-width",
          value: "56px",
          usage: "Trilho lateral (na estreita, barra inferior de 44 px).",
        },
        {
          name: "rail-item",
          value: "44px",
          usage: "Item do trilho: 8 painéis × 44 = 352 px em 375.",
        },
        { name: "header-height", value: "40px", usage: "Cabeçalho do painel." },
        { name: "focus-ring", value: "3px", usage: "Anel de foco em accent, afastado 2 px." },
      ],
    },
  };
}

// Conteúdo do docs/design-system/tokens.json, com a quebra de linha final do Prettier.
export function serializeDesignSystemTokens(): string {
  return `${JSON.stringify(buildDesignSystemTokens(), null, 2)}\n`;
}
