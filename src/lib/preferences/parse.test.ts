import { describe, expect, it } from "vitest";

import type { PanelConfig } from "@/lib/panels/resolve-panels";

import { parsePreferences, parsePreferencesForm } from "./parse";

const DEFAULT_PANELS: PanelConfig = {
  order: ["today", "agenda", "tasks"],
  hidden: [],
  initial: "today",
};
const PANEL_IDS = ["today", "agenda", "tasks"];

describe("parsePreferences", () => {
  it("sem linha, vale o padrão sem erro (CA2)", () => {
    expect(parsePreferences(undefined, DEFAULT_PANELS)).toEqual({
      theme: "dark",
      accent: "green",
      panels: DEFAULT_PANELS,
      clocks: [],
      invalid: [],
    });
  });

  it("com colunas nulas, vale o padrão sem erro (CA2)", () => {
    expect(
      parsePreferences({ theme: null, accent: null, panels: null, clocks: null }, DEFAULT_PANELS),
    ).toEqual({
      theme: "dark",
      accent: "green",
      panels: DEFAULT_PANELS,
      clocks: [],
      invalid: [],
    });
  });

  it("usa os valores válidos salvos", () => {
    const panels = { order: ["tasks", "today", "agenda"], hidden: ["agenda"], initial: "today" };
    const clocks = [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
    ];
    expect(
      parsePreferences({ theme: "light", accent: "blue", panels, clocks }, DEFAULT_PANELS),
    ).toEqual({
      theme: "light",
      accent: "blue",
      panels,
      clocks,
      invalid: [],
    });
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
});

type FormFields = {
  theme?: string;
  accent?: string;
  order?: string[];
  hidden?: string[];
  initial?: string;
  clocks?: { timeZone: string; label?: string }[];
};

function form(fields: FormFields) {
  const data = new FormData();
  if (fields.theme !== undefined) data.append("theme", fields.theme);
  if (fields.accent !== undefined) data.append("accent", fields.accent);
  for (const id of fields.order ?? []) data.append("order", id);
  for (const id of fields.hidden ?? []) data.append("hidden", id);
  if (fields.initial !== undefined) data.append("initial", fields.initial);
  for (const clock of fields.clocks ?? []) {
    data.append("clockTimeZone", clock.timeZone);
    data.append("clockLabel", clock.label ?? "");
  }
  return data;
}

const VALID: FormFields = {
  theme: "light",
  accent: "cyan",
  order: ["tasks", "today", "agenda"],
  hidden: ["agenda"],
  initial: "today",
};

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
      },
    });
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
  ])("recusa %s (CA11, CA12)", (_, fields, reason) => {
    expect(parsePreferencesForm(form(fields), PANEL_IDS)).toEqual({ ok: false, reason });
  });

  it("recusa arquivo no lugar de texto", () => {
    const data = form(VALID);
    data.set("theme", new Blob(["dark"]), "dark");
    expect(parsePreferencesForm(data, PANEL_IDS)).toEqual({
      ok: false,
      reason: "o tema escolhido é inválido",
    });
  });
});
