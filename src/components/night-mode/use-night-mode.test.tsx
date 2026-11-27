import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { resetNightModeClock } from "./clock-store";
import { useNightModeActive } from "./use-night-mode";

const NIGHT = { enabled: true, start: "22:00", end: "06:00" };

function Probe() {
  const { active, now } = useNightModeActive(NIGHT);
  return <p data-testid="state">{`${active ? "ativo" : "inativo"}:${now?.getHours() ?? "--"}`}</p>;
}

beforeEach(() => {
  vi.useFakeTimers();
  resetNightModeClock();
});

afterEach(() => {
  cleanup();
  resetNightModeClock();
  vi.useRealTimers();
});

it("recalcula a janela na virada de cada minuto, sem recarregar (CA5)", () => {
  vi.setSystemTime(new Date(2026, 0, 15, 21, 59, 30));
  render(<Probe />);
  expect(screen.getByTestId("state").textContent).toBe("inativo:21");

  act(() => vi.advanceTimersByTime(30_000));
  expect(screen.getByTestId("state").textContent).toBe("ativo:22");

  act(() => vi.advanceTimersByTime(7 * 3_600_000 + 59 * 60_000 + 30_000));
  expect(screen.getByTestId("state").textContent).toBe("ativo:5");

  act(() => vi.advanceTimersByTime(30_000));
  expect(screen.getByTestId("state").textContent).toBe("inativo:6");
});

it("ao remontar, lê a hora nova em vez da do último tick (CA5)", () => {
  vi.setSystemTime(new Date(2026, 0, 15, 21, 59, 30));
  const first = render(<Probe />);
  expect(screen.getByTestId("state").textContent).toBe("inativo:21");
  first.unmount();

  vi.setSystemTime(new Date(2026, 0, 15, 22, 30, 0));
  render(<Probe />);
  expect(screen.getByTestId("state").textContent).toBe("ativo:22");
});
