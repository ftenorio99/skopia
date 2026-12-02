import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import { DEFAULT_PRODUCTIVITY_ALERTS } from "@/lib/preferences/productivity-alerts";
import { dispatchCompletionAlerts } from "@/lib/productivity/alerts";
import { fetchProductivity } from "@/lib/productivity/fetch-productivity";
import type { ProductivitySnapshot } from "@/lib/productivity/types";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { ProductivityAlertObserver } from "./productivity-alert-observer";

vi.mock("@/lib/productivity/fetch-productivity", () => ({
  fetchProductivity: vi.fn(),
}));

vi.mock("@/lib/productivity/alerts", () => ({
  dispatchCompletionAlerts: vi.fn(async () => {}),
}));

vi.mock("@/lib/productivity/alert-dedupe", () => ({
  buildAlertEventId: (userId: string, kind: string, endsAt: string) =>
    `${userId}:${kind}:${endsAt}`,
  claimAlertEmission: vi.fn(async () => true),
  publishProductivitySync: vi.fn(),
  subscribeProductivitySync: vi.fn(() => () => {}),
}));

function makeSnapshot(overrides: Partial<ProductivitySnapshot> = {}): ProductivitySnapshot {
  return {
    pomodoro: {
      mode: "focus",
      status: "idle",
      durationMs: 1_500_000,
      endsAt: null,
      remainingMs: null,
      completedFocus: 0,
    },
    timer: {
      status: "idle",
      durationMs: 300_000,
      endsAt: null,
      remainingMs: null,
    },
    durations: { focus: 25, shortBreak: 5, longBreak: 15 },
    serverNow: "2026-12-01T22:00:00.000Z",
    clockOffsetMs: 0,
    ...overrides,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T22:00:00.000Z"));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("ProductivityAlertObserver (CA7, CA14)", () => {
  it("descarta expectativa sem emitir alerta quando servidor devolve paused ou outro endsAt (CA7)", async () => {
    const firstEndsAt = "2026-12-01T22:00:05.000Z";
    const replacedEndsAt = "2026-12-01T22:05:05.000Z";

    vi.mocked(fetchProductivity)
      .mockResolvedValueOnce(
        makeSnapshot({
          pomodoro: {
            mode: "focus",
            status: "running",
            durationMs: 1_500_000,
            endsAt: firstEndsAt,
            remainingMs: null,
            completedFocus: 0,
          },
          serverNow: "2026-12-01T22:00:00.000Z",
        }),
      )
      .mockResolvedValueOnce(
        makeSnapshot({
          pomodoro: {
            mode: "focus",
            status: "running",
            durationMs: 1_500_000,
            endsAt: replacedEndsAt,
            remainingMs: null,
            completedFocus: 0,
          },
          serverNow: "2026-12-01T22:00:05.000Z",
        }),
      );

    render(
      <RefreshRuntimeProvider userId="u1">
        <ProductivityAlertObserver
          userId="u1"
          alertsConfig={DEFAULT_PRODUCTIVITY_ALERTS}
          isProductivityActive={false}
          nightModeActive={false}
        />
      </RefreshRuntimeProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchProductivity).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(fetchProductivity).toHaveBeenCalledTimes(2);
    expect(dispatchCompletionAlerts).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("faz no máximo 3 tentativas com backoff em falha transitória e para sem loop (CA7)", async () => {
    const endsAt = "2026-12-01T22:00:05.000Z";

    vi.mocked(fetchProductivity)
      .mockResolvedValueOnce(
        makeSnapshot({
          timer: {
            status: "running",
            durationMs: 300_000,
            endsAt,
            remainingMs: null,
          },
          serverNow: "2026-12-01T22:00:00.000Z",
        }),
      )
      .mockRejectedValue(new Error("Falha de rede"));

    render(
      <RefreshRuntimeProvider userId="u1">
        <ProductivityAlertObserver
          userId="u1"
          alertsConfig={DEFAULT_PRODUCTIVITY_ALERTS}
          isProductivityActive={false}
          nightModeActive={false}
        />
      </RefreshRuntimeProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchProductivity).toHaveBeenCalledTimes(1);

    // Vence aos 5 s (1ª confirmação falha) + retries em 1 s, 2 s, 4 s = 4 chamadas pós-vencimento
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(fetchProductivity).toHaveBeenCalledTimes(5);
    expect(dispatchCompletionAlerts).not.toHaveBeenCalled();
  });

  it("para imediatamente sem retry quando servidor responde 401 (CA14)", async () => {
    const endsAt = "2026-12-01T22:00:05.000Z";

    vi.mocked(fetchProductivity)
      .mockResolvedValueOnce(
        makeSnapshot({
          timer: {
            status: "running",
            durationMs: 300_000,
            endsAt,
            remainingMs: null,
          },
          serverNow: "2026-12-01T22:00:00.000Z",
        }),
      )
      .mockRejectedValueOnce(new UnauthorizedError());

    render(
      <RefreshRuntimeProvider userId="u1">
        <ProductivityAlertObserver
          userId="u1"
          alertsConfig={DEFAULT_PRODUCTIVITY_ALERTS}
          isProductivityActive={false}
          nightModeActive={false}
        />
      </RefreshRuntimeProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(fetchProductivity).toHaveBeenCalledTimes(2);
    expect(dispatchCompletionAlerts).not.toHaveBeenCalled();
  });
});
