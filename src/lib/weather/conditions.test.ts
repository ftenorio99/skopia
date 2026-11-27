import { describe, expect, it } from "vitest";

import { CONDITION_LABELS, conditionFromWmo } from "./conditions";

describe("conditionFromWmo (CA6)", () => {
  it.each([
    [0, "clear"],
    [1, "clear"],
    [2, "partly-cloudy"],
    [3, "clouds"],
    [45, "fog"],
    [48, "fog"],
    [51, "rain"],
    [55, "rain"],
    [67, "rain"],
    [80, "rain"],
    [82, "rain"],
    [71, "snow"],
    [75, "snow"],
    [77, "snow"],
    [85, "snow"],
    [86, "snow"],
    [95, "thunderstorm"],
    [96, "thunderstorm"],
    [99, "thunderstorm"],
  ] as const)("mapeia o código %i para %s", (code, expected) => {
    expect(conditionFromWmo(code)).toBe(expected);
  });

  it.each([null, -1, 4, 44, 50, 68, 70, 78, 83, 87, 94, 100, 51.5, Number.NaN])(
    "código desconhecido ou fora da faixa (%s) vira unknown, nunca clear",
    (code) => {
      const condition = conditionFromWmo(code);
      expect(condition).toBe("unknown");
      expect(CONDITION_LABELS[condition]).toBe("Condição não informada");
    },
  );
});
