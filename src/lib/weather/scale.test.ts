import { describe, expect, it } from "vitest";

import { temperatureScale } from "./scale";
import type { WeatherDay } from "./types";

function day(min: number | null, max: number | null, date = "2026-01-15"): WeatherDay {
  return { date, condition: "clear", min, max };
}

describe("temperatureScale (SPEC-67, CA3)", () => {
  it("usa a menor mínima e a maior máxima dos dias", () => {
    const scale = temperatureScale(28, [
      day(18, 30),
      day(19, 31),
      day(17, 29),
      day(16, 27),
      day(15, 25),
    ]);
    expect(scale.lo).toBe(15);
    expect(scale.hi).toBe(31);
    expect(scale.days[0]).toEqual({ start: 3 / 16, end: 15 / 16 });
    expect(scale.days[1]).toEqual({ start: 4 / 16, end: 1 });
    expect(scale.days[4]).toEqual({ start: 0, end: 10 / 16 });
    expect(scale.position(28)).toBe(13 / 16);
  });

  it("inclui a temperatura atual quando ela passa das mínimas e das máximas", () => {
    const hot = temperatureScale(35, [day(20, 30), day(21, 31)]);
    expect(hot.hi).toBe(35);
    expect(hot.position(35)).toBe(1);
    const cold = temperatureScale(10, [day(20, 30)]);
    expect(cold.lo).toBe(10);
    expect(cold.position(10)).toBe(0);
  });

  it("deixa sem segmento o dia com mínima ou máxima nula e ignora os nulos na escala", () => {
    const scale = temperatureScale(20, [day(18, 26), day(null, 40), day(null, null), day(5, null)]);
    expect(scale.days[1]).toBeNull();
    expect(scale.days[2]).toBeNull();
    expect(scale.days[3]).toBeNull();
    expect(scale.lo).toBe(5);
    expect(scale.hi).toBe(40);
  });

  it("com todos os dias nulos, a escala é só a temperatura atual e fica centrada", () => {
    const scale = temperatureScale(22, [day(null, null), day(null, null)]);
    expect(scale.lo).toBe(22);
    expect(scale.hi).toBe(22);
    expect(scale.position(22)).toBe(0.5);
    expect(scale.days).toEqual([null, null]);
  });

  it("com hi = lo, centra o segmento e o marcador", () => {
    const scale = temperatureScale(20, [day(20, 20)]);
    expect(scale.days[0]).toEqual({ start: 0.5, end: 0.5 });
    expect(scale.position(20)).toBe(0.5);
  });

  it("aceita temperaturas negativas", () => {
    const scale = temperatureScale(-12, [day(-15, -5), day(30, 41)]);
    expect(scale.lo).toBe(-15);
    expect(scale.hi).toBe(41);
    expect(scale.position(-12)).toBeCloseTo(3 / 56);
    expect(scale.days[1]).toEqual({ start: 45 / 56, end: 1 });
  });
});
