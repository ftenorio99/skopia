// Leitura e validação das preferências (SPEC-10). Funções puras: a linha vem do banco e o
// formulário vem do navegador, e nenhum dos dois é confiável.
import type { PanelConfig } from "@/lib/panels/resolve-panels";

import {
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  isAccent,
  isTheme,
  type Accent,
  type Theme,
} from "./options";

export type InvalidField = "theme" | "accent" | "panels";

// Colunas da tabela user_preferences que viram preferência.
export type PreferencesRow = {
  theme: string | null;
  accent: string | null;
  panels: unknown;
};

export type Preferences = {
  theme: Theme;
  accent: Accent;
  panels: PanelConfig;
  // Campos com valor guardado que o app não reconhece: usam o padrão e aparecem no alerta.
  invalid: InvalidField[];
};

export type PreferencesValue = Omit<Preferences, "invalid">;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

// Só a forma: ids desconhecidos ou repetidos são do resolvePanels, que os ignora (SPEC-8).
function isPanelConfig(value: unknown): value is PanelConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const config = value as Record<string, unknown>;
  return (
    isStringArray(config.order) &&
    isStringArray(config.hidden) &&
    typeof config.initial === "string"
  );
}

// Linha ausente ou coluna nula vale o padrão sem erro; valor fora das opções vale o padrão
// daquele campo e entra em `invalid`.
export function parsePreferences(
  row: PreferencesRow | undefined,
  defaultPanels: PanelConfig,
): Preferences {
  const invalid: InvalidField[] = [];

  let theme = DEFAULT_THEME;
  if (row?.theme != null) {
    if (isTheme(row.theme)) theme = row.theme;
    else invalid.push("theme");
  }

  let accent = DEFAULT_ACCENT;
  if (row?.accent != null) {
    if (isAccent(row.accent)) accent = row.accent;
    else invalid.push("accent");
  }

  let panels = defaultPanels;
  if (row?.panels != null) {
    if (isPanelConfig(row.panels)) {
      const { order, hidden, initial } = row.panels;
      panels = { order, hidden, initial };
    } else {
      invalid.push("panels");
    }
  }

  return { theme, accent, panels, invalid };
}

export type FormResult = { ok: true; value: PreferencesValue } | { ok: false; reason: string };

function fail(reason: string): FormResult {
  return { ok: false, reason };
}

// Valida o envio de /settings. Campos: theme, accent, order (um por painel, na ordem),
// hidden (um por oculto) e initial. Qualquer valor fora do esperado recusa o envio inteiro.
export function parsePreferencesForm(formData: FormData, panelIds: readonly string[]): FormResult {
  const theme = formData.get("theme");
  if (!isTheme(theme)) return fail("o tema escolhido é inválido");

  const accent = formData.get("accent");
  if (!isAccent(accent)) return fail("a cor de ação escolhida é inválida");

  const order = formData.getAll("order");
  const known = new Set(panelIds);
  const isPermutation =
    order.length === panelIds.length &&
    new Set(order).size === order.length &&
    order.every((id) => typeof id === "string" && known.has(id));
  if (!isPermutation) return fail("a ordem dos painéis é inválida");
  const orderIds = order as string[];

  const hidden = formData.getAll("hidden");
  if (!hidden.every((id) => typeof id === "string" && known.has(id))) {
    return fail("os painéis ocultos são inválidos");
  }
  const hiddenIds = new Set(hidden as string[]);

  const visible = orderIds.filter((id) => !hiddenIds.has(id));
  if (visible.length === 0) return fail("deixe pelo menos um painel visível");

  const initial = formData.get("initial");
  if (typeof initial !== "string" || !visible.includes(initial)) {
    return fail("o painel inicial precisa estar visível");
  }

  return {
    ok: true,
    value: {
      theme,
      accent,
      panels: {
        order: orderIds,
        hidden: orderIds.filter((id) => hiddenIds.has(id)),
        initial,
      },
    },
  };
}
