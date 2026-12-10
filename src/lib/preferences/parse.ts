// Leitura e validação das preferências (SPEC-10). Funções puras: a linha vem do banco e o
// formulário vem do navegador, e nenhum dos dois é confiável.
import type { PanelConfig } from "@/lib/panels/resolve-panels";

import { isAttentionRepoList, parseAttentionReposText } from "./attention-repos";
import { isValidTimeZone, MAX_CLOCK_LABEL_LENGTH, MAX_CLOCKS, type ClockConfig } from "./clocks";
import {
  DEFAULT_ACCENT,
  DEFAULT_IDENTITY,
  DEFAULT_THEME,
  IDENTITY_ACCENT,
  isAccent,
  isIdentity,
  isAccentChoice,
  isTheme,
  type Accent,
  type AccentChoice,
  type Identity,
  type Theme,
} from "./options";

import {
  DEFAULT_NIGHT_MODE,
  isNightModeConfig,
  isValidTimeOfDay,
  type NightModeConfig,
} from "./night-mode";
import {
  DEFAULT_POMODORO_DURATIONS,
  isPomodoroDurations,
  parsePomodoroMinutes,
  type PomodoroDurations,
} from "./pomodoro-durations";
import {
  DEFAULT_PRODUCTIVITY_ALERTS,
  isProductivityAlertMode,
  isProductivityAlertsConfig,
  type ProductivityAlertsConfig,
} from "./productivity-alerts";
import {
  isWeatherLocation,
  MAX_LATITUDE,
  MAX_LONGITUDE,
  MAX_WEATHER_LOCATION_NAME_LENGTH,
  MIN_LATITUDE,
  MIN_LONGITUDE,
  parseCoordinate,
  type WeatherLocation,
} from "./weather-location";

export type InvalidField =
  | "theme"
  | "accent"
  | "identity"
  | "panels"
  | "clocks"
  | "weatherLocation"
  | "nightMode"
  | "pomodoroDurations"
  | "productivityAlerts"
  | "attentionRepos";

// Colunas da tabela user_preferences que viram preferência.
export type PreferencesRow = {
  theme: string | null;
  accent: string | null;
  panels: unknown;
  clocks?: unknown;
  weatherLocation?: unknown;
  nightMode?: unknown;
  pomodoroDurations?: unknown;
  productivityAlerts?: unknown;
  identity?: string | null;
  attentionRepos?: unknown;
};

export type Preferences = {
  theme: Theme;
  accent: Accent;
  panels: PanelConfig;
  clocks: ClockConfig[];
  weatherLocation: WeatherLocation | null;
  nightMode: NightModeConfig;
  pomodoroDurations: PomodoroDurations;
  productivityAlerts: ProductivityAlertsConfig;
  // Repositórios `dono/nome` da Central de Atenção (SPEC-85), até 10; vazia por padrão.
  attentionRepos: string[];
  // Cabine v2 (SPEC-63): identidade resolvida e escolha de acento. `accent` acima segue o
  // Cabine v1 (nulo e `identity` valem verde); `accentChoice` distingue "nunca escolheu" ou
  // "Cor da identidade" (`identity`) de uma cor explícita.
  identity: Identity;
  accentChoice: AccentChoice;
  // Campos com valor guardado que o app não reconhece: usam o padrão e aparecem no alerta.
  invalid: InvalidField[];
};

// O que o formulário de /settings grava (SPEC-64): a identidade e a cor de ação como guardadas,
// inclusive "Cor da identidade" (`identity`).
export type PreferencesValue = Omit<Preferences, "invalid" | "accent" | "accentChoice"> & {
  accent: AccentChoice;
};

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

function isClockConfig(value: unknown): value is ClockConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  if (typeof item.timeZone !== "string" || !isValidTimeZone(item.timeZone)) return false;
  if (item.label === null) return true;
  return typeof item.label === "string" && item.label.length <= MAX_CLOCK_LABEL_LENGTH;
}

function isClockConfigList(value: unknown): value is ClockConfig[] {
  return Array.isArray(value) && value.length <= MAX_CLOCKS && value.every(isClockConfig);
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
  let accentChoice: AccentChoice = IDENTITY_ACCENT;
  if (row?.accent != null) {
    if (isAccentChoice(row.accent)) {
      accentChoice = row.accent;
      if (isAccent(row.accent)) accent = row.accent;
    } else {
      invalid.push("accent");
    }
  }

  let identity = DEFAULT_IDENTITY;
  if (row?.identity != null) {
    if (isIdentity(row.identity)) identity = row.identity;
    else invalid.push("identity");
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

  let clocks: ClockConfig[] = [];
  if (row?.clocks != null) {
    if (isClockConfigList(row.clocks)) {
      clocks = row.clocks.map((item) => ({
        timeZone: item.timeZone,
        label: item.label === null || item.label.trim() === "" ? null : item.label.trim(),
      }));
    } else {
      invalid.push("clocks");
    }
  }

  let weatherLocation: WeatherLocation | null = null;
  if (row?.weatherLocation != null) {
    if (isWeatherLocation(row.weatherLocation)) {
      weatherLocation = row.weatherLocation;
    } else {
      invalid.push("weatherLocation");
    }
  }

  let nightMode = DEFAULT_NIGHT_MODE;
  if (row?.nightMode != null) {
    if (isNightModeConfig(row.nightMode)) {
      nightMode = { ...row.nightMode };
    } else {
      invalid.push("nightMode");
    }
  }

  let pomodoroDurations = DEFAULT_POMODORO_DURATIONS;
  if (row?.pomodoroDurations != null) {
    if (isPomodoroDurations(row.pomodoroDurations)) {
      const { focus, shortBreak, longBreak } = row.pomodoroDurations;
      pomodoroDurations = { focus, shortBreak, longBreak };
    } else {
      invalid.push("pomodoroDurations");
    }
  }

  let productivityAlerts = DEFAULT_PRODUCTIVITY_ALERTS;
  if (row?.productivityAlerts != null) {
    if (isProductivityAlertsConfig(row.productivityAlerts)) {
      const { alertMode, notifyOnComplete } = row.productivityAlerts;
      productivityAlerts = { alertMode, notifyOnComplete };
    } else {
      invalid.push("productivityAlerts");
    }
  }

  let attentionRepos: string[] = [];
  if (row?.attentionRepos != null) {
    if (isAttentionRepoList(row.attentionRepos)) {
      attentionRepos = [...row.attentionRepos];
    } else {
      invalid.push("attentionRepos");
    }
  }

  return {
    theme,
    accent,
    panels,
    clocks,
    weatherLocation,
    nightMode,
    pomodoroDurations,
    productivityAlerts,
    attentionRepos,
    identity,
    accentChoice,
    invalid,
  };
}

export type FormResult = { ok: true; value: PreferencesValue } | { ok: false; reason: string };

function fail(reason: string): FormResult {
  return { ok: false, reason };
}

// Valida o envio de /settings. Campos: identity, theme, accent, order (um por painel, na
// ordem), hidden (um por oculto) e initial. Qualquer valor fora do esperado recusa o envio
// inteiro.
export function parsePreferencesForm(formData: FormData, panelIds: readonly string[]): FormResult {
  const identity = formData.get("identity");
  if (!isIdentity(identity)) return fail("a identidade visual escolhida é inválida");

  const theme = formData.get("theme");
  if (!isTheme(theme)) return fail("o tema escolhido é inválido");

  const accent = formData.get("accent");
  if (!isAccentChoice(accent)) return fail("a cor de ação escolhida é inválida");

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

  const rawTimeZones = formData.getAll("clockTimeZone");
  const rawLabels = formData.getAll("clockLabel");
  if (rawTimeZones.length > MAX_CLOCKS) {
    return fail("escolha no máximo 4 relógios adicionais");
  }

  const clocks: ClockConfig[] = [];
  for (let i = 0; i < rawTimeZones.length; i += 1) {
    const rawTimeZone = rawTimeZones[i];
    const rawLabel = rawLabels[i] ?? "";
    if (typeof rawTimeZone !== "string" || typeof rawLabel !== "string") {
      return fail("o fuso horário informado é inválido");
    }
    const timeZone = rawTimeZone.trim();
    if (!isValidTimeZone(timeZone)) {
      return fail("o fuso horário informado é inválido");
    }
    const trimmedLabel = rawLabel.trim();
    if (trimmedLabel.length > MAX_CLOCK_LABEL_LENGTH) {
      return fail("o rótulo do relógio deve ter no máximo 30 caracteres");
    }
    clocks.push({
      timeZone,
      label: trimmedLabel === "" ? null : trimmedLabel,
    });
  }

  const weatherResult = parseWeatherLocationForm(formData);
  if (!weatherResult.ok) return weatherResult;

  const nightResult = parseNightModeForm(formData);
  if (!nightResult.ok) return nightResult;

  const pomodoroResult = parsePomodoroForm(formData);
  if (!pomodoroResult.ok) return pomodoroResult;

  const alertsResult = parseProductivityAlertsForm(formData);
  if (!alertsResult.ok) return alertsResult;

  // Campo ausente vale lista vazia; texto inválido recusa o envio inteiro (SPEC-85). Com a
  // lista do token (SPEC-91), as caixas marcadas chegam como vários `attentionRepos`; no modo
  // texto, o campo é `attentionReposText`. Sem modo, vale o texto em `attentionRepos` (#85).
  const mode = formData.get("attentionReposMode");
  const attentionValues =
    mode === "list"
      ? formData.getAll("attentionRepos")
      : [formData.get(mode === "text" ? "attentionReposText" : "attentionRepos") ?? ""];
  if (attentionValues.some((value) => typeof value !== "string")) {
    return fail("a lista de repositórios da Central de Atenção é inválida");
  }
  const attentionResult = parseAttentionReposText(attentionValues.join("\n"));
  if (!attentionResult.ok) return fail(attentionResult.reason);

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
      clocks,
      weatherLocation: weatherResult.value,
      nightMode: nightResult.value,
      pomodoroDurations: pomodoroResult.value,
      productivityAlerts: alertsResult.value,
      attentionRepos: attentionResult.value,
      identity,
    },
  };
}

const POMODORO_FIELDS: { field: string; key: keyof PomodoroDurations; name: string }[] = [
  { field: "pomodoroFocus", key: "focus", name: "do foco" },
  { field: "pomodoroShortBreak", key: "shortBreak", name: "da pausa curta" },
  { field: "pomodoroLongBreak", key: "longBreak", name: "da pausa longa" },
];

// Durações do pomodoro (SPEC-37): minutos inteiros de 1 a 180, os dois limites aceitos.
function parsePomodoroForm(
  formData: FormData,
): { ok: true; value: PomodoroDurations } | { ok: false; reason: string } {
  const value = { ...DEFAULT_POMODORO_DURATIONS };
  for (const { field, key, name } of POMODORO_FIELDS) {
    const minutes = parsePomodoroMinutes(formData.get(field));
    if (minutes === null) {
      return {
        ok: false,
        reason: `a duração ${name} deve ser um número inteiro de 1 a 180 minutos`,
      };
    }
    value[key] = minutes;
  }
  return { ok: true, value };
}

function parseProductivityAlertsForm(
  formData: FormData,
): { ok: true; value: ProductivityAlertsConfig } | { ok: false; reason: string } {
  const alertMode = formData.get("productivityAlertMode");
  if (!isProductivityAlertMode(alertMode)) {
    return { ok: false, reason: "o modo de alerta da produtividade é inválido" };
  }
  const notifyRaw = formData.get("productivityNotify");
  if (notifyRaw !== null && notifyRaw !== "on") {
    return { ok: false, reason: "a notificação da produtividade é inválida" };
  }
  return {
    ok: true,
    value: { alertMode, notifyOnComplete: notifyRaw === "on" },
  };
}

function parseNightModeForm(
  formData: FormData,
): { ok: true; value: NightModeConfig } | { ok: false; reason: string } {
  const enabledRaw = formData.get("nightEnabled");
  if (enabledRaw !== null && enabledRaw !== "on") {
    return { ok: false, reason: "o modo noturno é inválido" };
  }
  const enabled = enabledRaw === "on";

  const start = formData.get("nightStart");
  if (!isValidTimeOfDay(start)) {
    return { ok: false, reason: "o horário de início do modo noturno é inválido" };
  }
  const end = formData.get("nightEnd");
  if (!isValidTimeOfDay(end)) {
    return { ok: false, reason: "o horário de fim do modo noturno é inválido" };
  }
  if (start === end) {
    return { ok: false, reason: "o início e o fim do modo noturno precisam ser diferentes" };
  }

  return { ok: true, value: { enabled, start, end } };
}

function readOptionalTextField(formData: FormData, field: string): string | null {
  const value = formData.get(field);
  if (value === null) return "";
  if (typeof value !== "string") return null;
  return value.trim();
}

function parseWeatherLocationForm(
  formData: FormData,
): { ok: true; value: WeatherLocation | null } | { ok: false; reason: string } {
  const name = readOptionalTextField(formData, "weatherName");
  const latRaw = readOptionalTextField(formData, "weatherLatitude");
  const lonRaw = readOptionalTextField(formData, "weatherLongitude");
  const timeZone = readOptionalTextField(formData, "weatherTimeZone");

  if (name === null || latRaw === null || lonRaw === null || timeZone === null) {
    return {
      ok: false,
      reason:
        "preencha nome, latitude, longitude e fuso do local do clima, ou deixe os quatro vazios",
    };
  }

  const filledCount = [name, latRaw, lonRaw, timeZone].filter((v) => v.length > 0).length;
  if (filledCount === 0) return { ok: true, value: null };
  if (filledCount < 4) {
    return {
      ok: false,
      reason:
        "preencha nome, latitude, longitude e fuso do local do clima, ou deixe os quatro vazios",
    };
  }

  if (name.length > MAX_WEATHER_LOCATION_NAME_LENGTH) {
    return { ok: false, reason: "o nome do local do clima deve ter no máximo 40 caracteres" };
  }

  const latitude = parseCoordinate(latRaw, MIN_LATITUDE, MAX_LATITUDE);
  if (latitude === null) {
    return { ok: false, reason: "a latitude deve ser um número entre -90 e 90" };
  }

  const longitude = parseCoordinate(lonRaw, MIN_LONGITUDE, MAX_LONGITUDE);
  if (longitude === null) {
    return { ok: false, reason: "a longitude deve ser um número entre -180 e 180" };
  }

  if (!isValidTimeZone(timeZone)) {
    return { ok: false, reason: "o fuso horário do local do clima é inválido" };
  }

  return {
    ok: true,
    value: { name, latitude, longitude, timeZone },
  };
}
