import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSource } from "@/components/runtime/use-source";
import { defineSource } from "@/lib/runtime/define-source";
import { createFakeStorage } from "@/test/fake-storage";

import { RefreshRuntimeProvider } from "./refresh-runtime-provider";

const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>();
const source = defineSource({
  key: "demo",
  fetcher,
  intervalMs: 5_000,
  staleAfterMs: 30_000,
  cache: false,
});

function SourcePanel() {
  const snapshot = useSource(source);
  return <p data-testid="data">{snapshot.data ?? "vazio"}</p>;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  fetcher.mockReset().mockResolvedValue("dado");
  vi.spyOn(window, "localStorage", "get").mockReturnValue(createFakeStorage());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RefreshRuntimeProvider", () => {
  it("com paused, não busca ao montar (CA9)", async () => {
    render(
      <RefreshRuntimeProvider userId="A" paused>
        <SourcePanel />
      </RefreshRuntimeProvider>,
    );
    await act(async () => {});
    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.getByTestId("data").textContent).toBe("vazio");
  });

  it("sem paused, busca ao montar (CA9)", async () => {
    render(
      <RefreshRuntimeProvider userId="A">
        <SourcePanel />
      </RefreshRuntimeProvider>,
    );
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("data").textContent).toBe("dado");
  });
});
