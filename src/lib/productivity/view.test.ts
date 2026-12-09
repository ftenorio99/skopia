import { describe, expect, it } from "vitest";

import {
  clockOffset,
  filledMarkers,
  formatClock,
  remainingFraction,
  remainingSeconds,
  sessionsLabel,
  stoppedSeconds,
} from "./view";

const NOW = Date.UTC(2026, 10, 27, 12, 0, 0);

describe("tempo na tela (CA6)", () => {
  it("arredonda para cima e nunca fica negativo", () => {
    expect(remainingSeconds(NOW + 1, NOW)).toBe(1);
    expect(formatClock(remainingSeconds(NOW + 1, NOW))).toBe("00:01");
    expect(remainingSeconds(NOW, NOW)).toBe(0);
    expect(remainingSeconds(NOW - 5000, NOW)).toBe(0);
    expect(formatClock(remainingSeconds(NOW - 5000, NOW))).toBe("00:00");
    expect(remainingSeconds(NOW + 1001, NOW)).toBe(2);
  });

  it("formata MM:SS e deixa os minutos crescerem acima de 99", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(5 * 60)).toBe("05:00");
    expect(formatClock(12 * 60 + 34)).toBe("12:34");
    expect(formatClock(60 * 60)).toBe("60:00");
    expect(formatClock(180 * 60)).toBe("180:00");
  });

  it("a correção pelo serverNow faz um aparelho adiantado 5 min mostrar o mesmo restante", () => {
    const endsAt = NOW + 10 * 60_000;
    const ahead = NOW + 5 * 60_000;
    const offset = clockOffset(new Date(NOW).toISOString(), ahead);
    expect(offset).toBe(-5 * 60_000);
    expect(remainingSeconds(endsAt, ahead + offset)).toBe(remainingSeconds(endsAt, NOW));
    expect(clockOffset("não é data", NOW)).toBe(0);
  });

  it("contagem parada mostra a duração cheia, o restante ou zero", () => {
    const base = { durationMs: 25 * 60_000, endsAt: null, remainingMs: null };
    expect(stoppedSeconds({ ...base, status: "idle" })).toBe(25 * 60);
    expect(stoppedSeconds({ ...base, status: "paused", remainingMs: 480_000 })).toBe(480);
    expect(stoppedSeconds({ ...base, status: "completed" })).toBe(0);
  });
});

describe("sessões", () => {
  it("rótulo no singular e no plural", () => {
    expect(sessionsLabel(0)).toBe("0 sessões");
    expect(sessionsLabel(1)).toBe("1 sessão");
    expect(sessionsLabel(4)).toBe("4 sessões");
  });

  it.each([
    [0, 0],
    [1, 1],
    [3, 3],
    [4, 4],
    [5, 1],
    [8, 4],
  ])("contador %i preenche %i marcadores", (count, filled) => {
    expect(filledMarkers(count)).toBe(filled);
  });
});

describe("anel de progresso (SPEC-68 CA3)", () => {
  const MIN = 60_000;

  it("parado com a duração cheia vale 1", () => {
    expect(remainingFraction(25 * 60, 25 * MIN)).toBe(1);
  });

  it("rodando ou pausado vale o restante sobre a duração", () => {
    expect(remainingFraction(750, 25 * MIN)).toBe(0.5);
    expect(remainingFraction(8 * 60, 25 * MIN)).toBeCloseTo(0.32);
  });

  it("concluído vale 0", () => {
    expect(remainingFraction(0, 25 * MIN)).toBe(0);
  });

  it("fica entre 0 e 1", () => {
    expect(remainingFraction(31 * 60, 25 * MIN)).toBe(1);
    expect(remainingFraction(-5, 25 * MIN)).toBe(0);
  });

  it("duração zero ou inválida vale 0, sem dividir por zero", () => {
    expect(remainingFraction(10, 0)).toBe(0);
    expect(remainingFraction(10, Number.NaN)).toBe(0);
    expect(remainingFraction(Number.NaN, 25 * MIN)).toBe(0);
  });
});
