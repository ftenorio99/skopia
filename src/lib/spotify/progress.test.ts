import { describe, expect, test } from "vitest";

import { formatTrackTime, livePosition, progressFraction } from "./progress";

describe("livePosition (SPEC-66 CA3)", () => {
  test("tocando, soma o tempo desde a resposta", () => {
    expect(livePosition(65_000, 243_000, 1_000, 4_000, true)).toBe(68_000);
  });

  test("pausado, fica na posição informada", () => {
    expect(livePosition(65_000, 243_000, 1_000, 60_000, false)).toBe(65_000);
  });

  test("não passa da duração nem fica negativa", () => {
    expect(livePosition(240_000, 243_000, 0, 10_000, true)).toBe(243_000);
    expect(livePosition(-5, 243_000, 0, 0, false)).toBe(0);
    // Relógio local voltou: não desconta.
    expect(livePosition(65_000, 243_000, 5_000, 1_000, true)).toBe(65_000);
  });

  test("sem `fetchedAt`, usa a posição informada", () => {
    expect(livePosition(65_000, 243_000, undefined, 10_000, true)).toBe(65_000);
  });

  test("duração 0", () => {
    expect(livePosition(65_000, 0, 0, 10_000, true)).toBe(0);
  });
});

describe("progressFraction", () => {
  test("fração limitada a [0, 1], sem dividir por zero", () => {
    expect(progressFraction(121_500, 243_000)).toBe(0.5);
    expect(progressFraction(300_000, 243_000)).toBe(1);
    expect(progressFraction(10, 0)).toBe(0);
  });
});

test("formatTrackTime", () => {
  expect(formatTrackTime(65_999)).toBe("1:05");
  expect(formatTrackTime(0)).toBe("0:00");
  expect(formatTrackTime(-1)).toBe("0:00");
});
