import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatClockTime, formatTodayDate } from "@/lib/preferences/clocks";

import { TodayPanel } from "./today-panel";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TodayPanel", () => {
  it("exibe o relógio principal em 24h tabular-nums e a data em português sem fusos secundários (CA2)", () => {
    vi.useFakeTimers();
    const fixed = new Date("2026-01-15T10:30:15-03:00");
    vi.setSystemTime(fixed);

    render(<TodayPanel clocks={[]} />);

    const expectedTime = formatClockTime(fixed);
    const expectedDate = formatTodayDate(fixed);

    const timeEl = screen.getByText(expectedTime);
    expect(timeEl.tagName).toBe("TIME");
    expect(timeEl.className).toContain("tabular-nums");
    expect(timeEl.className).toContain("font-mono");
    expect(screen.getByText(expectedDate)).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Relógios de outros fusos" })).toBeNull();
  });

  it("exibe os relógios secundários com rótulo customizado ou nome derivado do fuso (CA5)", () => {
    vi.useFakeTimers();
    const fixed = new Date("2026-01-15T13:30:00Z");
    vi.setSystemTime(fixed);

    render(
      <TodayPanel
        clocks={[
          { timeZone: "America/New_York", label: "Nova York" },
          { timeZone: "Europe/London", label: null },
        ]}
      />,
    );

    const list = screen.getByRole("list", { name: "Relógios de outros fusos" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);

    expect(within(items[0]).getByText("Nova York")).toBeTruthy();
    expect(within(items[0]).getByText(formatClockTime(fixed, "America/New_York"))).toBeTruthy();

    expect(within(items[1]).getByText("London")).toBeTruthy();
    expect(within(items[1]).getByText(formatClockTime(fixed, "Europe/London"))).toBeTruthy();
  });

  it("atualiza o relógio principal e os secundários na virada do minuto (CA6)", () => {
    vi.useFakeTimers();
    const start = new Date("2026-01-15T13:30:45Z");
    vi.setSystemTime(start);

    // Fuso secundário com 14 h de diferença do UTC: o horário dele nunca coincide
    // com o do relógio principal, qualquer que seja o fuso do ambiente de teste.
    const secondaryZone = "Pacific/Kiritimati";
    render(<TodayPanel clocks={[{ timeZone: secondaryZone, label: "Kiritimati" }]} />);

    expect(screen.getByText(formatClockTime(start))).toBeTruthy();
    expect(screen.getByText(formatClockTime(start, secondaryZone))).toBeTruthy();

    // Avança 15 segundos até a virada do minuto (13:31:00Z).
    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    const next = new Date("2026-01-15T13:31:00Z");
    expect(screen.getByText(formatClockTime(next))).toBeTruthy();
    expect(screen.getByText(formatClockTime(next, secondaryZone))).toBeTruthy();
  });

  it("renderiza rótulo com HTML como texto puro", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T13:30:00Z"));

    const { container } = render(
      <TodayPanel clocks={[{ timeZone: "UTC", label: "<script>alert(1)</script>" }]} />,
    );

    expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();
    expect(container.querySelector("script")).toBeNull();
  });
});
