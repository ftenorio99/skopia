import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useSource } from "@/components/runtime/use-source";
import { defineSource } from "@/lib/runtime/define-source";
import { createFakeStorage } from "@/test/fake-storage";

import { NightModePause } from "./night-mode-pause";
import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";

const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>();
const source = defineSource({
  key: "demo-pause",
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

it("pausa antes de o painel assinar e retoma quando a camada sai (CA9, CA10)", async () => {
  const view = render(
    <RefreshRuntimeProvider userId="A">
      <NightModePause active />
      <SourcePanel />
    </RefreshRuntimeProvider>,
  );
  await act(async () => {});
  expect(fetcher).not.toHaveBeenCalled();

  view.rerender(
    <RefreshRuntimeProvider userId="A">
      <NightModePause active={false} />
      <SourcePanel />
    </RefreshRuntimeProvider>,
  );
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(fetcher).toHaveBeenCalledTimes(1);
});
