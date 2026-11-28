import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatClock } from "@/lib/productivity/view";

import { useCountdown, useExpired } from "./use-countdown";

const NOW = Date.UTC(2026, 10, 27, 12, 0, 0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useCountdown (CA6)", () => {
  it("conta a cada segundo até zero e para", () => {
    const { result } = renderHook(() => useCountdown(NOW + 3000, 0));
    expect(result.current).toBe(3);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(2);
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("restante de 1 ms mostra 00:01", () => {
    const { result } = renderHook(() => useCountdown(NOW + 1, 0));
    expect(formatClock(result.current!)).toBe("00:01");
  });

  it("sem contagem devolve null sem agendar nada", () => {
    const { result } = renderHook(() => useCountdown(null, 0));
    expect(result.current).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("um aparelho adiantado 5 min, com a correção, mostra o mesmo restante", () => {
    const endsAt = NOW + 10 * 60_000;
    const exact = renderHook(() => useCountdown(endsAt, 0));
    vi.setSystemTime(NOW + 5 * 60_000);
    const ahead = renderHook(() => useCountdown(endsAt, -5 * 60_000));
    expect(ahead.result.current).toBe(exact.result.current);
    expect(formatClock(ahead.result.current!)).toBe("10:00");
  });
});

describe("useExpired (CA6)", () => {
  it("vira true no fim e dispara uma busca só", () => {
    const onExpire = vi.fn();
    const { result, rerender } = renderHook(
      ({ offset }) => useExpired(NOW + 2000, offset, onExpire),
      { initialProps: { offset: 0 } },
    );
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1999));
    expect(result.current).toBe(false);
    expect(onExpire).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
    expect(onExpire).toHaveBeenCalledOnce();

    // Uma resposta nova com outra medida do relógio não dispara outra busca.
    rerender({ offset: 3 });
    act(() => vi.advanceTimersByTime(5000));
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("já vencida na montagem mostra concluída e busca uma vez", () => {
    const onExpire = vi.fn();
    const { result } = renderHook(() => useExpired(NOW - 1000, 0, onExpire));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(0));
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("sem contagem, nunca", () => {
    const onExpire = vi.fn();
    const { result } = renderHook(() => useExpired(null, 0, onExpire));
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current).toBe(false);
    expect(onExpire).not.toHaveBeenCalled();
  });
});
