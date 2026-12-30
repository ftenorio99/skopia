import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useScreenWakeLock } from "./use-screen-wake-lock";

class FakeSentinel extends EventTarget {
  released = false;
  release = vi.fn(async () => this.drop());
  drop() {
    if (this.released) return;
    this.released = true;
    this.dispatchEvent(new Event("release"));
  }
}

let sentinels: FakeSentinel[] = [];
let visibility: DocumentVisibilityState = "visible";
const request = vi.fn<(type: string) => Promise<FakeSentinel>>();

const held = () => sentinels.filter((sentinel) => !sentinel.released).length;
const flush = () => act(async () => vi.advanceTimersByTimeAsync(0));

async function grant() {
  const sentinel = new FakeSentinel();
  sentinels.push(sentinel);
  return sentinel;
}

// Como o navegador: ao ocultar, a trava cai antes do evento.
async function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  if (next === "hidden") for (const sentinel of sentinels) sentinel.drop();
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  sentinels = [];
  visibility = "visible";
  request.mockReset().mockImplementation(grant);
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "wakeLock");
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useScreenWakeLock (#161)", () => {
  it("ligado, pede a trava `screen`; desligado, não pede nada (CA2)", async () => {
    const view = renderHook(({ on }) => useScreenWakeLock(on), { initialProps: { on: false } });
    await act(async () => vi.advanceTimersByTimeAsync(180_000));
    expect(request).not.toHaveBeenCalled();

    view.rerender({ on: true });
    await flush();
    expect(request).toHaveBeenCalledExactlyOnceWith("screen");
    expect(held()).toBe(1);
  });

  it("ocultar e voltar gera um pedido novo, com uma trava só (CA3)", async () => {
    renderHook(() => useScreenWakeLock(true));
    await flush();
    await setVisibility("hidden");
    expect(held()).toBe(0);
    await act(async () => vi.advanceTimersByTimeAsync(180_000));
    expect(request).toHaveBeenCalledTimes(1);

    await setVisibility("visible");
    await setVisibility("visible");
    expect(request).toHaveBeenCalledTimes(2);
    expect(held()).toBe(1);
  });

  it("aberto com a página oculta, só pede quando ela aparece (CA3)", async () => {
    visibility = "hidden";
    renderHook(() => useScreenWakeLock(true));
    await flush();
    expect(request).not.toHaveBeenCalled();
    await setVisibility("visible");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("se a página oculta e volta antes da resposta, a recusa gera outro pedido na hora (CA3)", async () => {
    let refuse: (error: Error) => void = () => {};
    request.mockImplementationOnce(() => new Promise((_, reject) => (refuse = reject)));
    renderHook(() => useScreenWakeLock(true));
    await setVisibility("hidden");
    await setVisibility("visible");
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => refuse(new Error("oculta")));
    expect(request).toHaveBeenCalledTimes(2);
    expect(held()).toBe(1);
  });

  it("recusado, tenta de novo a cada 60 s, até conseguir (CA4)", async () => {
    request.mockRejectedValueOnce(new Error("bateria")).mockRejectedValueOnce(new Error("bateria"));
    renderHook(() => useScreenWakeLock(true));
    await act(async () => vi.advanceTimersByTimeAsync(59_999));
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(request).toHaveBeenCalledTimes(2);
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(held()).toBe(1);
    await act(async () => vi.advanceTimersByTimeAsync(180_000));
    expect(request).toHaveBeenCalledTimes(3);
  });

  it.each(["pointerup", "touchend"])("recusado, tenta de novo no toque: %s (CA4)", async (type) => {
    request.mockRejectedValueOnce(new Error("sem toque"));
    renderHook(() => useScreenWakeLock(true));
    await flush();
    await act(async () => {
      document.dispatchEvent(new Event(type));
    });
    expect(held()).toBe(1);
    // Com a trava ativa, o toque não pede outra.
    await act(async () => {
      document.dispatchEvent(new Event(type));
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("solta pelo sistema com a página visível, volta em 60 s (CA4)", async () => {
    renderHook(() => useScreenWakeLock(true));
    await flush();
    sentinels[0].drop();
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(request).toHaveBeenCalledTimes(2);
    expect(held()).toBe(1);
  });

  it("ao sair ou desligar, solta a trava e para as tentativas (CA5, CA6)", async () => {
    const view = renderHook(({ on }) => useScreenWakeLock(on), { initialProps: { on: true } });
    await flush();
    view.rerender({ on: false });
    expect(held()).toBe(0);
    view.rerender({ on: true });
    await flush();
    expect(held()).toBe(1);
    view.unmount();
    expect(held()).toBe(0);
    await act(async () => vi.advanceTimersByTimeAsync(180_000));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("a trava que chega depois da saída é solta (CA5)", async () => {
    let answer: (sentinel: FakeSentinel) => void = () => {};
    request.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const view = renderHook(() => useScreenWakeLock(true));
    view.unmount();
    const late = await grant();
    await act(async () => answer(late));
    expect(late.release).toHaveBeenCalledTimes(1);
  });

  it("sem a API, nada acontece (CA7)", async () => {
    Reflect.deleteProperty(navigator, "wakeLock");
    expect(() => renderHook(() => useScreenWakeLock(true))).not.toThrow();
  });
});
