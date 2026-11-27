import { describe, expect, it } from "vitest";

import {
  DEFAULT_NIGHT_MODE,
  isNightModeActive,
  isNightModeConfig,
  isValidTimeOfDay,
  type NightModeConfig,
} from "./night-mode";

function at(hours: number, minutes: number, seconds = 0) {
  return new Date(2026, 0, 15, hours, minutes, seconds);
}

describe("isValidTimeOfDay", () => {
  it("aceita 00:00 a 23:59 e recusa o resto", () => {
    expect(isValidTimeOfDay("00:00")).toBe(true);
    expect(isValidTimeOfDay("23:59")).toBe(true);
    expect(isValidTimeOfDay("22:00")).toBe(true);
    expect(isValidTimeOfDay("24:00")).toBe(false);
    expect(isValidTimeOfDay("22:60")).toBe(false);
    expect(isValidTimeOfDay("22:0")).toBe(false);
    expect(isValidTimeOfDay("7:00")).toBe(false);
    expect(isValidTimeOfDay("22:00 ")).toBe(false);
    expect(isValidTimeOfDay(2200)).toBe(false);
  });
});

describe("isNightModeConfig", () => {
  it("aceita a forma certa, inclusive a virada da meia-noite", () => {
    expect(isNightModeConfig({ enabled: true, start: "22:00", end: "06:00" })).toBe(true);
    expect(isNightModeConfig({ enabled: false, start: "00:00", end: "23:59" })).toBe(true);
  });

  it.each([
    ["texto", "texto"],
    ["nulo", null],
    ["sem enabled", { start: "22:00", end: "06:00" }],
    ["enabled não booleano", { enabled: "sim", start: "22:00", end: "06:00" }],
    ["start inválido", { enabled: true, start: "24:00", end: "06:00" }],
    ["end inválido", { enabled: true, start: "22:00", end: "22:60" }],
    ["start igual a end", { enabled: true, start: "22:00", end: "22:00" }],
  ])("recusa %s (CA2)", (_, value) => {
    expect(isNightModeConfig(value)).toBe(false);
  });
});

describe("isNightModeActive (CA4)", () => {
  const night: NightModeConfig = { enabled: true, start: "22:00", end: "06:00" };

  it("desligado nunca vale", () => {
    expect(isNightModeActive({ ...night, enabled: false }, at(23, 0))).toBe(false);
  });

  it("vale de 22:00 inclusive a 06:00 exclusivo, atravessando a meia-noite", () => {
    expect(isNightModeActive(night, at(21, 59))).toBe(false);
    expect(isNightModeActive(night, at(22, 0))).toBe(true);
    expect(isNightModeActive(night, at(23, 59))).toBe(true);
    expect(isNightModeActive(night, at(0, 0))).toBe(true);
    expect(isNightModeActive(night, at(5, 59))).toBe(true);
    expect(isNightModeActive(night, at(6, 0))).toBe(false);
  });

  it("vale de 08:00 inclusive a 17:00 exclusivo, sem cruzar a meia-noite", () => {
    const day: NightModeConfig = { enabled: true, start: "08:00", end: "17:00" };
    expect(isNightModeActive(day, at(7, 59))).toBe(false);
    expect(isNightModeActive(day, at(8, 0))).toBe(true);
    expect(isNightModeActive(day, at(16, 59))).toBe(true);
    expect(isNightModeActive(day, at(17, 0))).toBe(false);
  });

  it("ignora os segundos", () => {
    expect(isNightModeActive(night, at(22, 0, 59))).toBe(true);
    expect(isNightModeActive(night, at(6, 0, 0))).toBe(false);
  });

  it("com início igual ao fim, nunca vale", () => {
    expect(isNightModeActive({ enabled: true, start: "22:00", end: "22:00" }, at(22, 0))).toBe(
      false,
    );
  });

  it("o padrão fica desligado", () => {
    expect(DEFAULT_NIGHT_MODE).toEqual({ enabled: false, start: "22:00", end: "06:00" });
    expect(isNightModeActive(DEFAULT_NIGHT_MODE, at(22, 30))).toBe(false);
  });
});
