import { describe, expect, it } from "vitest";

import type { PanelConfig } from "@/lib/panels/resolve-panels";

import { DEFAULT_NIGHT_MODE } from "./night-mode";
import { parsePreferences, parsePreferencesForm } from "./parse";
import { DEFAULT_POMODORO_DURATIONS } from "./pomodoro-durations";
import { DEFAULT_PRODUCTIVITY_ALERTS } from "./productivity-alerts";

const DEFAULT_PANELS: PanelConfig = {
  order: ["today", "agenda", "tasks"],
  hidden: [],
  initial: "today",
};
const PANEL_IDS = ["today", "agenda", "tasks"];

describe("parsePreferences — identidade do Cabine v2 (SPEC-63)", () => {
  it.each([null, undefined])("identidade %s vale cockpit sem alerta (CA2)", (identity) => {
    const result = parsePreferences(
      { theme: null, accent: null, panels: null, identity },
      DEFAULT_PANELS,
    );
    expect(result.identity).toBe("cockpit");
    expect(result.invalid).toEqual([]);
  });

  it.each([
    "precision",
    "ambient",
    "cockpit",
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
  ] as const)("usa a identidade %s salva (CA2; CA1 da SPEC-101)", (identity) => {
    const result = parsePreferences(
      { theme: null, accent: null, panels: null, identity },
      DEFAULT_PANELS,
    );
    expect(result.identity).toBe(identity);
    expect(result.invalid).toEqual([]);
  });

  it.each(["neon", "", "Cockpit", " cockpit"])(
    "identidade desconhecida %j vale cockpit e entra em invalid (CA2)",
    (identity) => {
      const result = parsePreferences(
        { theme: null, accent: null, panels: null, identity },
        DEFAULT_PANELS,
      );
      expect(result.identity).toBe("cockpit");
      expect(result.invalid).toEqual(["identity"]);
    },
  );
});

describe("parsePreferences — cor de ação e escolha de acento (SPEC-63)", () => {
  it.each([
    ["sem linha", undefined, "green", "identity", []],
    ["nula", null, "green", "identity", []],
    ["Cor da identidade", "identity", "green", "identity", []],
    ["verde", "green", "green", "green", []],
    ["azul", "blue", "blue", "blue", []],
    ["âmbar", "amber", "amber", "amber", []],
    ["violeta", "violet", "violet", "violet", []],
    ["ciano", "cyan", "cyan", "cyan", []],
    ["desconhecida", "neon", "green", "identity", ["accent"]],
    ["maiúscula", "Identity", "green", "identity", ["accent"]],
  ])("cor %s → accent %s / accentChoice (CA4)", (_name, stored, accent, accentChoice, invalid) => {
    const row = stored === undefined ? undefined : { theme: null, accent: stored, panels: null };
    const result = parsePreferences(row, DEFAULT_PANELS);
    expect(result.accent).toBe(accent);
    expect(result.accentChoice).toBe(accentChoice);
    expect(result.invalid).toEqual(invalid);
  });
});

describe("parsePreferences", () => {
  it("sem linha, vale o padrão sem erro (CA2)", () => {
    expect(parsePreferences(undefined, DEFAULT_PANELS)).toEqual({
      theme: "dark",
      accent: "green",
      panels: DEFAULT_PANELS,
      clocks: [],
      weatherLocation: null,
      nightMode: DEFAULT_NIGHT_MODE,
      pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
      productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
      attentionRepos: [],
      identity: "cockpit",
      accentChoice: "identity",
      invalid: [],
    });
  });

  it("com colunas nulas, vale o padrão sem erro (CA2)", () => {
    expect(
      parsePreferences(
        { theme: null, accent: null, panels: null, clocks: null, weatherLocation: null },
        DEFAULT_PANELS,
      ),
    ).toEqual({
      theme: "dark",
      accent: "green",
      panels: DEFAULT_PANELS,
      clocks: [],
      weatherLocation: null,
      nightMode: DEFAULT_NIGHT_MODE,
      pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
      productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
      attentionRepos: [],
      identity: "cockpit",
      accentChoice: "identity",
      invalid: [],
    });
  });

  it("usa os valores válidos salvos", () => {
    const panels = { order: ["tasks", "today", "agenda"], hidden: ["agenda"], initial: "today" };
    const clocks = [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ];
    const weatherLocation = {
      name: "Brasília",
      latitude: -15.79,
      longitude: -47.88,
      timeZone: "America/Sao_Paulo",
    };
    expect(
      parsePreferences(
        { theme: "light", accent: "blue", panels, clocks, weatherLocation },
        DEFAULT_PANELS,
      ),
    ).toEqual({
      theme: "light",
      accent: "blue",
      panels,
      clocks,
      weatherLocation,
      nightMode: DEFAULT_NIGHT_MODE,
      pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
      productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
      attentionRepos: [],
      identity: "cockpit",
      accentChoice: "blue",
      invalid: [],
    });
  });

  it("usa o modo noturno válido salvo (CA2)", () => {
    const nightMode = { enabled: true, start: "23:59", end: "00:00" };
    expect(
      parsePreferences({ theme: null, accent: null, panels: null, nightMode }, DEFAULT_PANELS)
        .nightMode,
    ).toEqual(nightMode);
  });

  it.each([
    ["texto", "texto"],
    ["objeto sem enabled", { start: "22:00", end: "06:00" }],
    ["enabled não booleano", { enabled: "sim", start: "22:00", end: "06:00" }],
    ["início fora do formato", { enabled: true, start: "24:00", end: "06:00" }],
    ["fim fora do formato", { enabled: true, start: "22:00", end: "22:60" }],
    ["início igual ao fim", { enabled: true, start: "22:00", end: "22:00" }],
  ])("modo noturno inválido (%s) cai no padrão e entra em invalid (CA2)", (_, nightMode) => {
    const result = parsePreferences(
      { theme: null, accent: null, panels: null, nightMode },
      DEFAULT_PANELS,
    );
    expect(result.nightMode).toEqual(DEFAULT_NIGHT_MODE);
    expect(result.invalid).toEqual(["nightMode"]);
  });

  it.each(["sepia", "Dark", " dark", ""])(
    "tema %j inválido cai no padrão e entra em invalid, sem mexer na cor (CA8)",
    (theme) => {
      const result = parsePreferences({ theme, accent: "violet", panels: null }, DEFAULT_PANELS);
      expect(result.theme).toBe("dark");
      expect(result.accent).toBe("violet");
      expect(result.invalid).toEqual(["theme"]);
    },
  );

  it("cor inválida cai no padrão e entra em invalid, sem mexer no tema (CA8)", () => {
    const result = parsePreferences(
      { theme: "light", accent: "Blue", panels: null },
      DEFAULT_PANELS,
    );
    expect(result.theme).toBe("light");
    expect(result.accent).toBe("green");
    expect(result.invalid).toEqual(["accent"]);
  });

  it.each([
    ["texto", "texto"],
    ["order não é lista", { order: 1, hidden: [], initial: "today" }],
    ["sem initial", { order: [], hidden: [] }],
    ["hidden com número", { order: [], hidden: [1], initial: "today" }],
    ["lista", ["today"]],
  ])("painéis sem a forma esperada (%s) usam o padrão e entram em invalid (CA9)", (_, panels) => {
    const result = parsePreferences({ theme: null, accent: null, panels }, DEFAULT_PANELS);
    expect(result.panels).toEqual(DEFAULT_PANELS);
    expect(result.invalid).toEqual(["panels"]);
  });

  it("painéis com a forma certa e ids desconhecidos ou repetidos não são inválidos (CA9)", () => {
    const panels = { order: ["velho", "tasks", "tasks"], hidden: ["sumiu"], initial: "outro" };
    const result = parsePreferences({ theme: null, accent: null, panels }, DEFAULT_PANELS);
    expect(result.panels).toEqual(panels);
    expect(result.invalid).toEqual([]);
  });

  it("lista todos os campos inválidos, na ordem tema, cor, painéis, relógios", () => {
    const result = parsePreferences(
      { theme: "x", accent: "y", panels: 3, clocks: "invalido" },
      DEFAULT_PANELS,
    );
    expect(result.invalid).toEqual(["theme", "accent", "panels", "clocks"]);
  });

  it("aceita até 4 relógios válidos e normaliza rótulo em branco para null (CA3)", () => {
    const result = parsePreferences(
      {
        theme: null,
        accent: null,
        panels: null,
        clocks: [
          { timeZone: "America/New_York", label: "Nova York" },
          { timeZone: "Europe/London", label: "   " },
          { timeZone: "Asia/Tokyo", label: null },
          { timeZone: "UTC", label: "a".repeat(30) },
        ],
      },
      DEFAULT_PANELS,
    );
    expect(result.clocks).toEqual([
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
      { timeZone: "Asia/Tokyo", label: null },
      { timeZone: "UTC", label: "a".repeat(30) },
    ]);
    expect(result.invalid).toEqual([]);
  });

  it.each([
    ["texto", "texto"],
    ["objeto", { timeZone: "UTC", label: null }],
    [
      "mais de 4 relógios",
      [
        { timeZone: "UTC", label: null },
        { timeZone: "Europe/London", label: null },
        { timeZone: "Europe/Paris", label: null },
        { timeZone: "Asia/Tokyo", label: null },
        { timeZone: "America/New_York", label: null },
      ],
    ],
    ["fuso inválido", [{ timeZone: "Mars/Olympus", label: null }]],
    ["fuso vazio", [{ timeZone: "", label: null }]],
    ["item não objeto", [null]],
    ["label não string", [{ timeZone: "UTC", label: 123 }]],
    ["label maior que 30 caracteres", [{ timeZone: "UTC", label: "a".repeat(31) }]],
  ])("relógios inválidos (%s) caem em [] e entram em invalid (CA3)", (_, clocks) => {
    const result = parsePreferences(
      { theme: null, accent: null, panels: null, clocks },
      DEFAULT_PANELS,
    );
    expect(result.clocks).toEqual([]);
    expect(result.invalid).toEqual(["clocks"]);
  });

  it.each([
    ["texto", "Brasília"],
    ["sem fuso", { name: "Brasília", latitude: -15.79, longitude: -47.88 }],
    [
      "nome vazio",
      { name: "", latitude: -15.79, longitude: -47.88, timeZone: "America/Sao_Paulo" },
    ],
    [
      "nome com 41 caracteres",
      { name: "A".repeat(41), latitude: -15.79, longitude: -47.88, timeZone: "America/Sao_Paulo" },
    ],
    [
      "latitude acima de 90",
      { name: "Brasília", latitude: 90.0001, longitude: -47.88, timeZone: "America/Sao_Paulo" },
    ],
    [
      "longitude abaixo de -180",
      { name: "Brasília", latitude: -15.79, longitude: -180.0001, timeZone: "America/Sao_Paulo" },
    ],
    ["fuso inválido", { name: "Brasília", latitude: -15.79, longitude: -47.88, timeZone: "Mars" }],
  ])("local do clima inválido (%s) cai em null e entra em invalid (CA2)", (_, weatherLocation) => {
    const result = parsePreferences(
      { theme: null, accent: null, panels: null, weatherLocation },
      DEFAULT_PANELS,
    );
    expect(result.weatherLocation).toBeNull();
    expect(result.invalid).toEqual(["weatherLocation"]);
  });
});

type FormFields = {
  identity?: string;
  theme?: string;
  accent?: string;
  order?: string[];
  hidden?: string[];
  initial?: string;
  clocks?: { timeZone: string; label?: string }[];
  weatherName?: string;
  weatherLatitude?: string;
  weatherLongitude?: string;
  weatherTimeZone?: string;
  nightEnabled?: string;
  nightStart?: string;
  nightEnd?: string;
  pomodoroFocus?: string;
  pomodoroShortBreak?: string;
  pomodoroLongBreak?: string;
  productivityAlertMode?: string;
  productivityNotify?: string;
  attentionRepos?: string;
};

function form(fields: FormFields) {
  const data = new FormData();
  if (fields.identity !== undefined) data.append("identity", fields.identity);
  if (fields.theme !== undefined) data.append("theme", fields.theme);
  if (fields.accent !== undefined) data.append("accent", fields.accent);
  for (const id of fields.order ?? []) data.append("order", id);
  for (const id of fields.hidden ?? []) data.append("hidden", id);
  if (fields.initial !== undefined) data.append("initial", fields.initial);
  for (const clock of fields.clocks ?? []) {
    data.append("clockTimeZone", clock.timeZone);
    data.append("clockLabel", clock.label ?? "");
  }
  if (fields.weatherName !== undefined) data.append("weatherName", fields.weatherName);
  if (fields.weatherLatitude !== undefined) data.append("weatherLatitude", fields.weatherLatitude);
  if (fields.weatherLongitude !== undefined)
    data.append("weatherLongitude", fields.weatherLongitude);
  if (fields.weatherTimeZone !== undefined) data.append("weatherTimeZone", fields.weatherTimeZone);
  if (fields.nightEnabled !== undefined) data.append("nightEnabled", fields.nightEnabled);
  if (fields.nightStart !== undefined) data.append("nightStart", fields.nightStart);
  if (fields.nightEnd !== undefined) data.append("nightEnd", fields.nightEnd);
  if (fields.pomodoroFocus !== undefined) data.append("pomodoroFocus", fields.pomodoroFocus);
  if (fields.pomodoroShortBreak !== undefined)
    data.append("pomodoroShortBreak", fields.pomodoroShortBreak);
  if (fields.pomodoroLongBreak !== undefined)
    data.append("pomodoroLongBreak", fields.pomodoroLongBreak);
  if (fields.productivityAlertMode !== undefined)
    data.append("productivityAlertMode", fields.productivityAlertMode);
  if (fields.productivityNotify !== undefined)
    data.append("productivityNotify", fields.productivityNotify);
  if (fields.attentionRepos !== undefined) data.append("attentionRepos", fields.attentionRepos);
  return data;
}

const VALID: FormFields = {
  identity: "cockpit",
  theme: "light",
  accent: "cyan",
  order: ["tasks", "today", "agenda"],
  hidden: ["agenda"],
  initial: "today",
  nightStart: "22:00",
  nightEnd: "06:00",
  pomodoroFocus: "25",
  pomodoroShortBreak: "5",
  pomodoroLongBreak: "15",
  productivityAlertMode: "visual-sound",
};

describe("durações do pomodoro guardadas (CA23)", () => {
  const row = (pomodoroDurations: unknown) => ({
    theme: null,
    accent: null,
    panels: null,
    pomodoroDurations,
  });

  it("coluna nula vale 25 / 5 / 15 sem alerta", () => {
    const result = parsePreferences(row(null), DEFAULT_PANELS);
    expect(result.pomodoroDurations).toEqual({ focus: 25, shortBreak: 5, longBreak: 15 });
    expect(result.invalid).toEqual([]);
  });

  it("devolve o valor salvo nos limites", () => {
    const saved = { focus: 1, shortBreak: 180, longBreak: 15 };
    expect(parsePreferences(row(saved), DEFAULT_PANELS)).toMatchObject({
      pomodoroDurations: saved,
      invalid: [],
    });
  });

  it.each([
    ["campo faltando", { focus: 25, shortBreak: 5 }],
    ["zero", { focus: 0, shortBreak: 5, longBreak: 15 }],
    ["181", { focus: 25, shortBreak: 181, longBreak: 15 }],
    ["decimal", { focus: 25, shortBreak: 5, longBreak: 2.5 }],
    ["texto", { focus: "25", shortBreak: 5, longBreak: 15 }],
    ["não objeto", "25/5/15"],
    ["array", [25, 5, 15]],
  ])("%s vale o padrão e entra em invalid", (_, value) => {
    const result = parsePreferences(row(value), DEFAULT_PANELS);
    expect(result.pomodoroDurations).toEqual(DEFAULT_POMODORO_DURATIONS);
    expect(result.invalid).toEqual(["pomodoroDurations"]);
  });
});

describe("parsePreferencesForm", () => {
  it("aceita um envio válido e guarda os ocultos na ordem dos painéis", () => {
    const result = parsePreferencesForm(
      form({
        ...VALID,
        hidden: ["agenda", "tasks"],
        initial: "today",
        clocks: [
          { timeZone: "America/New_York", label: " Nova York " },
          { timeZone: "Europe/London", label: "   " },
        ],
      }),
      PANEL_IDS,
    );
    expect(result).toEqual({
      ok: true,
      value: {
        theme: "light",
        accent: "cyan",
        panels: {
          order: ["tasks", "today", "agenda"],
          hidden: ["tasks", "agenda"],
          initial: "today",
        },
        clocks: [
          { timeZone: "America/New_York", label: "Nova York" },
          { timeZone: "Europe/London", label: null },
        ],
        weatherLocation: null,
        nightMode: DEFAULT_NIGHT_MODE,
        pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
        productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
        attentionRepos: [],
        identity: "cockpit",
      },
    });
  });

  it.each(["precision", "ambient", "cockpit"])(
    "aceita a identidade %s e a devolve como guardada (CA22)",
    (identity) => {
      const result = parsePreferencesForm(form({ ...VALID, identity }), PANEL_IDS);
      expect(result.ok && result.value.identity).toBe(identity);
    },
  );

  it.each([
    ["ausente", undefined],
    ["vazia", ""],
    ["desconhecida", "neon"],
    ["maiúscula", "Cockpit"],
    ["com espaço", " cockpit"],
    ["com HTML", "<script>alert(1)</script>"],
  ])("recusa a identidade %s (CA22)", (_name, identity) => {
    expect(parsePreferencesForm(form({ ...VALID, identity }), PANEL_IDS)).toEqual({
      ok: false,
      reason: "a identidade visual escolhida é inválida",
    });
  });

  it.each(["identity", "green", "blue", "amber", "violet", "cyan"])(
    "aceita a cor de ação %s e a devolve como guardada (CA22)",
    (accent) => {
      const result = parsePreferencesForm(form({ ...VALID, accent }), PANEL_IDS);
      expect(result.ok && result.value.accent).toBe(accent);
    },
  );

  it("aceita local do clima válido com vírgula decimal e nos limites exatos (CA3)", () => {
    const result = parsePreferencesForm(
      form({
        ...VALID,
        weatherName: "  Brasília  ",
        weatherLatitude: "-15,79",
        weatherLongitude: "-47.88",
        weatherTimeZone: "America/Sao_Paulo",
      }),
      PANEL_IDS,
    );
    expect(result).toEqual({
      ok: true,
      value: {
        theme: "light",
        accent: "cyan",
        panels: {
          order: ["tasks", "today", "agenda"],
          hidden: ["agenda"],
          initial: "today",
        },
        clocks: [],
        weatherLocation: {
          name: "Brasília",
          latitude: -15.79,
          longitude: -47.88,
          timeZone: "America/Sao_Paulo",
        },
        nightMode: DEFAULT_NIGHT_MODE,
        pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
        productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
        attentionRepos: [],
        identity: "cockpit",
      },
    });

    const limits = parsePreferencesForm(
      form({
        ...VALID,
        weatherName: "A".repeat(40),
        weatherLatitude: "90",
        weatherLongitude: "-180",
        weatherTimeZone: "UTC",
      }),
      PANEL_IDS,
    );
    expect(limits.ok).toBe(true);
    if (limits.ok) {
      expect(limits.value.weatherLocation).toEqual({
        name: "A".repeat(40),
        latitude: 90,
        longitude: -180,
        timeZone: "UTC",
      });
    }
  });

  it("aceita o modo noturno desligado e ligado, inclusive atravessando a meia-noite (CA3)", () => {
    const off = parsePreferencesForm(
      form({ ...VALID, nightStart: "22:00", nightEnd: "06:00" }),
      PANEL_IDS,
    );
    expect(off.ok && off.value.nightMode).toEqual({
      enabled: false,
      start: "22:00",
      end: "06:00",
    });

    const on = parsePreferencesForm(
      form({ ...VALID, nightEnabled: "on", nightStart: "23:59", nightEnd: "00:00" }),
      PANEL_IDS,
    );
    expect(on.ok && on.value.nightMode).toEqual({
      enabled: true,
      start: "23:59",
      end: "00:00",
    });
  });

  it("grava weatherLocation null quando os quatro campos estão vazios (CA3)", () => {
    const result = parsePreferencesForm(
      form({
        ...VALID,
        weatherName: "  ",
        weatherLatitude: "",
        weatherLongitude: "   ",
        weatherTimeZone: "",
      }),
      PANEL_IDS,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.weatherLocation).toBeNull();
  });

  it.each<[string, FormFields, string]>([
    [
      "tema com HTML",
      { ...VALID, theme: "<script>alert(1)</script>" },
      "o tema escolhido é inválido",
    ],
    ["tema ausente", { ...VALID, theme: undefined }, "o tema escolhido é inválido"],
    ["cor vazia", { ...VALID, accent: "" }, "a cor de ação escolhida é inválida"],
    ["cor ausente", { ...VALID, accent: undefined }, "a cor de ação escolhida é inválida"],
    ["cor maiúscula", { ...VALID, accent: "Identity" }, "a cor de ação escolhida é inválida"],
    [
      "ordem com id repetido",
      { ...VALID, order: ["today", "today", "agenda", "tasks"] },
      "a ordem dos painéis é inválida",
    ],
    [
      "ordem com id a mais",
      { ...VALID, order: ["today", "agenda", "tasks", "extra"] },
      "a ordem dos painéis é inválida",
    ],
    [
      "ordem faltando id",
      { ...VALID, order: ["today", "agenda"] },
      "a ordem dos painéis é inválida",
    ],
    [
      "ordem com repetido no lugar de um id",
      { ...VALID, order: ["today", "today", "agenda"] },
      "a ordem dos painéis é inválida",
    ],
    ["oculto desconhecido", { ...VALID, hidden: ["outro"] }, "os painéis ocultos são inválidos"],
    [
      "todos ocultos",
      { ...VALID, hidden: ["today", "agenda", "tasks"] },
      "deixe pelo menos um painel visível",
    ],
    ["inicial oculto", { ...VALID, initial: "agenda" }, "o painel inicial precisa estar visível"],
    ["inicial ausente", { ...VALID, initial: undefined }, "o painel inicial precisa estar visível"],
    [
      "inicial desconhecido",
      { ...VALID, initial: "outro" },
      "o painel inicial precisa estar visível",
    ],
    [
      "fuso horário vazio",
      { ...VALID, clocks: [{ timeZone: "   ", label: "Teste" }] },
      "o fuso horário informado é inválido",
    ],
    [
      "fuso horário inválido",
      { ...VALID, clocks: [{ timeZone: "Mars/Olympus", label: "" }] },
      "o fuso horário informado é inválido",
    ],
    [
      "mais de 4 relógios",
      {
        ...VALID,
        clocks: [
          { timeZone: "UTC" },
          { timeZone: "Europe/London" },
          { timeZone: "Europe/Paris" },
          { timeZone: "Asia/Tokyo" },
          { timeZone: "America/New_York" },
        ],
      },
      "escolha no máximo 4 relógios adicionais",
    ],
    [
      "rótulo com mais de 30 caracteres",
      { ...VALID, clocks: [{ timeZone: "UTC", label: "a".repeat(31) }] },
      "o rótulo do relógio deve ter no máximo 30 caracteres",
    ],
    [
      "apenas parte dos campos do clima",
      { ...VALID, weatherName: "Brasília", weatherLatitude: "-15.79" },
      "preencha nome, latitude, longitude e fuso do local do clima, ou deixe os quatro vazios",
    ],
    [
      "nome do local com 41 caracteres",
      {
        ...VALID,
        weatherName: "A".repeat(41),
        weatherLatitude: "-15.79",
        weatherLongitude: "-47.88",
        weatherTimeZone: "America/Sao_Paulo",
      },
      "o nome do local do clima deve ter no máximo 40 caracteres",
    ],
    ...(
      [
        ["latitude acima de 90", "90.0001"],
        ["latitude abaixo de -90", "-90.0001"],
        ["latitude não numérica", "abc"],
        ["latitude Infinity", "Infinity"],
        ["latitude 1e400", "1e400"],
      ] as const
    ).map(([label, lat]): [string, FormFields, string] => [
      label,
      {
        ...VALID,
        weatherName: "Brasília",
        weatherLatitude: lat,
        weatherLongitude: "-47.88",
        weatherTimeZone: "America/Sao_Paulo",
      },
      "a latitude deve ser um número entre -90 e 90",
    ]),
    ...(
      [
        ["longitude acima de 180", "180.0001"],
        ["longitude abaixo de -180", "-180.0001"],
      ] as const
    ).map(([label, lon]): [string, FormFields, string] => [
      label,
      {
        ...VALID,
        weatherName: "Brasília",
        weatherLatitude: "-15.79",
        weatherLongitude: lon,
        weatherTimeZone: "America/Sao_Paulo",
      },
      "a longitude deve ser um número entre -180 e 180",
    ]),
    [
      "fuso do clima inválido",
      {
        ...VALID,
        weatherName: "Brasília",
        weatherLatitude: "-15.79",
        weatherLongitude: "-47.88",
        weatherTimeZone: "Mars/Olympus",
      },
      "o fuso horário do local do clima é inválido",
    ],
    [
      "modo noturno com valor adulterado",
      { ...VALID, nightEnabled: "talvez" },
      "o modo noturno é inválido",
    ],
    [
      "início do modo noturno vazio",
      { ...VALID, nightStart: "", nightEnd: "06:00" },
      "o horário de início do modo noturno é inválido",
    ],
    [
      "fim do modo noturno inválido",
      { ...VALID, nightStart: "22:00", nightEnd: "22:60" },
      "o horário de fim do modo noturno é inválido",
    ],
    [
      "início igual ao fim do modo noturno",
      { ...VALID, nightStart: "22:00", nightEnd: "22:00" },
      "o início e o fim do modo noturno precisam ser diferentes",
    ],
    [
      "início do modo noturno com script",
      { ...VALID, nightStart: "<script>alert(1)</script>" },
      "o horário de início do modo noturno é inválido",
    ],
    [
      "modo noturno sem os horários",
      {
        identity: "cockpit",
        theme: "light",
        accent: "cyan",
        order: ["tasks", "today", "agenda"],
        initial: "today",
      },
      "o horário de início do modo noturno é inválido",
    ],
  ])("recusa %s (CA11, CA12)", (_, fields, reason) => {
    expect(parsePreferencesForm(form(fields), PANEL_IDS)).toEqual({ ok: false, reason });
  });

  it("aceita as durações do pomodoro nos limites, com espaços em volta (CA24)", () => {
    const result = parsePreferencesForm(
      form({ ...VALID, pomodoroFocus: " 1 ", pomodoroShortBreak: "180", pomodoroLongBreak: "15" }),
      PANEL_IDS,
    );
    expect(result.ok && result.value.pomodoroDurations).toEqual({
      focus: 1,
      shortBreak: 180,
      longBreak: 15,
    });
  });

  const POMODORO_FIELDS = [
    ["pomodoroFocus", "a duração do foco deve ser um número inteiro de 1 a 180 minutos"],
    [
      "pomodoroShortBreak",
      "a duração da pausa curta deve ser um número inteiro de 1 a 180 minutos",
    ],
    ["pomodoroLongBreak", "a duração da pausa longa deve ser um número inteiro de 1 a 180 minutos"],
  ] as const;
  const BAD_MINUTES = ["", "0", "181", "-5", "2.5", "abc", "<script>alert(1)</script>", "1e2"];

  it.each(
    POMODORO_FIELDS.flatMap(([field, reason]) =>
      BAD_MINUTES.map((value) => [field, value, reason]),
    ),
  )("recusa %s = %j (CA24)", (field, value, reason) => {
    expect(parsePreferencesForm(form({ ...VALID, [field]: value }), PANEL_IDS)).toEqual({
      ok: false,
      reason,
    });
  });

  it("recusa as durações do pomodoro ausentes (CA24)", () => {
    expect(parsePreferencesForm(form({ ...VALID, pomodoroFocus: undefined }), PANEL_IDS)).toEqual({
      ok: false,
      reason: POMODORO_FIELDS[0][1],
    });
  });

  it("recusa arquivo no lugar de texto", () => {
    const data = form(VALID);
    data.set("theme", new Blob(["dark"]), "dark");
    expect(parsePreferencesForm(data, PANEL_IDS)).toEqual({
      ok: false,
      reason: "o tema escolhido é inválido",
    });
  });

  it.each(["visual", "visual-vibration", "visual-sound"] as const)(
    "aceita modo de alerta %s e notificação booleana (CA3)",
    (alertMode) => {
      const result = parsePreferencesForm(
        form({ ...VALID, productivityAlertMode: alertMode, productivityNotify: "on" }),
        PANEL_IDS,
      );
      expect(result.ok && result.value.productivityAlerts).toEqual({
        alertMode,
        notifyOnComplete: true,
      });
    },
  );

  it.each(["", "audio", "<script>alert(1)</script>", undefined])(
    "recusa modo de alerta inválido %j (CA3)",
    (badMode) => {
      expect(
        parsePreferencesForm(form({ ...VALID, productivityAlertMode: badMode }), PANEL_IDS),
      ).toEqual({
        ok: false,
        reason: "o modo de alerta da produtividade é inválido",
      });
    },
  );

  it("recusa notificação da produtividade adulterada (CA3)", () => {
    expect(
      parsePreferencesForm(form({ ...VALID, productivityNotify: "talvez" }), PANEL_IDS),
    ).toEqual({
      ok: false,
      reason: "a notificação da produtividade é inválida",
    });
  });
});

describe("alertas da produtividade guardados (CA2)", () => {
  const row = (productivityAlerts: unknown) => ({
    theme: null,
    accent: null,
    panels: null,
    productivityAlerts,
  });

  it("coluna nula vale visual-sound sem notificação e sem alerta", () => {
    const result = parsePreferences(row(null), DEFAULT_PANELS);
    expect(result.productivityAlerts).toEqual({
      alertMode: "visual-sound",
      notifyOnComplete: false,
    });
    expect(result.invalid).toEqual([]);
  });

  it("devolve o valor salvo quando válido", () => {
    const saved = { alertMode: "visual-vibration" as const, notifyOnComplete: true };
    expect(parsePreferences(row(saved), DEFAULT_PANELS)).toMatchObject({
      productivityAlerts: saved,
      invalid: [],
    });
  });

  it.each([
    ["alertMode inválido", { alertMode: "beep", notifyOnComplete: false }],
    ["notifyOnComplete não booleano", { alertMode: "visual", notifyOnComplete: "true" }],
    ["campo faltando", { alertMode: "visual" }],
    ["não objeto", "visual-sound"],
    ["array", ["visual"]],
  ])("%s vale o padrão e entra em invalid", (_, value) => {
    const result = parsePreferences(row(value), DEFAULT_PANELS);
    expect(result.productivityAlerts).toEqual(DEFAULT_PRODUCTIVITY_ALERTS);
    expect(result.invalid).toEqual(["productivityAlerts"]);
  });
});

describe("repositórios da Central de Atenção (SPEC-85)", () => {
  const row = (attentionRepos: unknown) => ({
    theme: null,
    accent: null,
    panels: null,
    attentionRepos,
  });

  it("lê a lista válida guardada (CA2)", () => {
    const result = parsePreferences(row(["ftenorio99/skopia"]), DEFAULT_PANELS);
    expect(result.attentionRepos).toEqual(["ftenorio99/skopia"]);
    expect(result.invalid).toEqual([]);
  });

  it.each(["texto", ["sem-barra"], { a: 1 }])(
    "valor inválido %j vira lista vazia e só ele entra em invalid (CA2)",
    (value) => {
      const result = parsePreferences(
        { theme: "light", accent: "blue", panels: null, attentionRepos: value },
        DEFAULT_PANELS,
      );
      expect(result.attentionRepos).toEqual([]);
      expect(result.theme).toBe("light");
      expect(result.accent).toBe("blue");
      expect(result.invalid).toEqual(["attentionRepos"]);
    },
  );

  it("o envio normaliza o campo e o guarda (CA3)", () => {
    const result = parsePreferencesForm(
      form({ ...VALID, attentionRepos: " https://github.com/ftenorio99/skopia \n\ndono/app\n" }),
      PANEL_IDS,
    );
    expect(result.ok && result.value.attentionRepos).toEqual(["ftenorio99/skopia", "dono/app"]);
  });

  it("sem o campo, lista vazia", () => {
    const result = parsePreferencesForm(form(VALID), PANEL_IDS);
    expect(result.ok && result.value.attentionRepos).toEqual([]);
  });

  it("recusa o envio inteiro com o campo inválido (CA3)", () => {
    expect(parsePreferencesForm(form({ ...VALID, attentionRepos: "a/b\nA/B" }), PANEL_IDS)).toEqual(
      { ok: false, reason: 'o repositório "A/B" aparece mais de uma vez' },
    );
  });
});

describe("repositórios da Central nos dois modos (SPEC-91, CA6)", () => {
  function withMode(mode: string, values: string[], text?: string) {
    const data = form(VALID);
    data.append("attentionReposMode", mode);
    for (const value of values) data.append("attentionRepos", value);
    if (text !== undefined) data.append("attentionReposText", text);
    return data;
  }

  it("modo lista: grava as caixas marcadas, ignorando o texto", () => {
    const result = parsePreferencesForm(
      withMode("list", ["ftenorio99/skopia", "dono/app"], "outro/ignorado"),
      PANEL_IDS,
    );
    expect(result.ok && result.value.attentionRepos).toEqual(["ftenorio99/skopia", "dono/app"]);
  });

  it("modo lista sem caixas marcadas: lista vazia", () => {
    const result = parsePreferencesForm(withMode("list", []), PANEL_IDS);
    expect(result.ok && result.value.attentionRepos).toEqual([]);
  });

  it("modo lista: mesmas validações do texto", () => {
    const eleven = Array.from({ length: 11 }, (_, index) => `dono/repo-${index}`);
    expect(parsePreferencesForm(withMode("list", eleven), PANEL_IDS)).toEqual({
      ok: false,
      reason: "a Central de Atenção acompanha no máximo 10 repositórios",
    });
    expect(parsePreferencesForm(withMode("list", ["a/b", "A/B"]), PANEL_IDS)).toEqual({
      ok: false,
      reason: 'o repositório "A/B" aparece mais de uma vez',
    });
  });

  it("modo texto: lê o campo de texto, ignorando caixas", () => {
    const result = parsePreferencesForm(
      withMode("text", ["ignorado/caixa"], "ftenorio99/skopia\n dono/app "),
      PANEL_IDS,
    );
    expect(result.ok && result.value.attentionRepos).toEqual(["ftenorio99/skopia", "dono/app"]);
  });
});
