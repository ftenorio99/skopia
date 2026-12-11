import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createBrokenStorage, createFakeStorage } from "@/test/fake-storage";

import { cacheKey } from "./cache";
import { defineSource, type SourceConfig } from "./define-source";
import { fetchJson, HttpError, UnauthorizedError } from "./fetch-json";
import { createRefreshRuntime } from "./runtime";

const NOW = 1_000_000;
const KEY = cacheKey("A", "demo");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Deixa as promessas resolverem e avança o relógio falso.
const advance = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

// Fonte cujas buscas são resolvidas à mão pelo teste.
function setup(
  override: Partial<SourceConfig<string>> = {},
  storage: Storage = createFakeStorage(),
) {
  const calls: {
    resolve: (data: string) => void;
    reject: (error: unknown) => void;
    signal: AbortSignal;
  }[] = [];
  const fetcher = vi.fn(
    (signal: AbortSignal) =>
      new Promise<string>((resolve, reject) => calls.push({ resolve, reject, signal })),
  );
  const source = defineSource<string>({
    key: "demo",
    fetcher,
    intervalMs: 5_000,
    staleAfterMs: 30_000,
    cache: false,
    ...override,
  });
  const runtime = createRefreshRuntime({ userId: "A", storage });
  const onChange = vi.fn();

  return {
    runtime,
    source,
    fetcher,
    calls,
    storage,
    onChange,
    snapshot: () => runtime.getSnapshot(source),
    subscribe: (active = true) => runtime.subscribe(source, { active }, onChange),
    async succeed(data = "dado") {
      calls.at(-1)!.resolve(data);
      await advance();
    },
    async fail(error: unknown = new Error("rede")) {
      calls.at(-1)!.reject(error);
      await advance();
    },
  };
}

describe("agendamento", () => {
  it("busca na hora, vira ready e agenda a próxima a partir do fim da anterior", async () => {
    const t = setup();
    t.subscribe();

    expect(t.snapshot().state).toBe("loading");
    expect(t.fetcher).toHaveBeenCalledTimes(1);

    await advance(2_000);
    await t.succeed("a");
    expect(t.snapshot()).toEqual({
      state: "ready",
      data: "a",
      fetchedAt: NOW + 2_000,
      error: undefined,
    });
    expect(t.onChange).toHaveBeenCalled();

    await advance(4_999);
    expect(t.fetcher).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });

  it("nunca sobrepõe uma busca lenta à seguinte", async () => {
    const t = setup();
    t.subscribe();

    await advance(14_999);

    expect(t.fetcher).toHaveBeenCalledTimes(1);
  });

  it("devolve o mesmo retrato enquanto nada muda", async () => {
    const t = setup();
    t.subscribe();
    await t.succeed();
    const first = t.snapshot();

    await advance(1_000);
    t.runtime.setPageVisible(true);

    expect(t.snapshot()).toBe(first);
  });

  it("não busca de novo com o refresh durante uma busca", () => {
    const t = setup();
    t.subscribe();

    t.runtime.refresh(t.source);

    expect(t.fetcher).toHaveBeenCalledTimes(1);
  });

  it("refresh busca na hora e recomeça o intervalo", async () => {
    const t = setup();
    t.subscribe();
    await t.succeed();
    await advance(1_000);

    t.runtime.refresh(t.source);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
    await t.succeed();
    await advance(4_999);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(t.fetcher).toHaveBeenCalledTimes(3);
  });
});

describe("assinantes", () => {
  it("compartilham a busca e o retrato; a fonte segue ativa com um deles ativo", async () => {
    const t = setup();
    const first = vi.fn();
    const second = vi.fn();
    const a = t.runtime.subscribe(t.source, { active: true }, first);
    const b = t.runtime.subscribe(t.source, { active: true }, second);

    expect(t.fetcher).toHaveBeenCalledTimes(1);
    await t.succeed();
    expect(first).toHaveBeenCalled();
    expect(second).toHaveBeenCalled();

    a.setActive(false);
    await advance(5_000);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
    await t.succeed();

    b.setActive(false);
    expect(t.snapshot().state).toBe("paused");
    await advance(60_000);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });

  it("quando o último sai, cancela a agenda", async () => {
    const t = setup();
    const a = t.subscribe();
    const b = t.subscribe();
    await t.succeed();

    a.unsubscribe();
    a.unsubscribe();
    b.unsubscribe();
    await advance(60_000);

    expect(t.fetcher).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("quando o último sai, aborta a busca em andamento e ignora o resultado", async () => {
    const t = setup();
    const a = t.subscribe();
    const b = t.subscribe();

    a.unsubscribe();
    expect(t.calls[0].signal.aborted).toBe(false);
    b.unsubscribe();
    expect(t.calls[0].signal.aborted).toBe(true);

    await t.succeed("tarde");
    expect(t.snapshot().data).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);

    t.subscribe();
    expect(t.fetcher).toHaveBeenCalledTimes(2);
    expect(t.snapshot().state).toBe("loading");
  });

  it("guarda o retrato em memória para o próximo assinante", async () => {
    const t = setup();
    const a = t.subscribe();
    await t.succeed("a");
    a.unsubscribe();
    await advance(2_000);

    t.subscribe();

    expect(t.snapshot()).toMatchObject({ state: "ready", data: "a" });
    await advance(2_999);
    expect(t.fetcher).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });

  it("dispose para tudo e o runtime continua utilizável", async () => {
    const t = setup();
    const a = t.subscribe();

    t.runtime.dispose();
    expect(t.calls[0].signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    a.setActive(false);
    a.unsubscribe();

    t.subscribe();
    await t.succeed("b");
    expect(t.snapshot()).toMatchObject({ state: "ready", data: "b" });
  });
});

describe("dado velho", () => {
  it("é ready em 29 999 ms e stale em 30 000 ms, sozinho, com a busca pendurada", async () => {
    const t = setup({ timeoutMs: 100_000 });
    t.subscribe();
    await t.succeed("a");
    t.onChange.mockClear();

    await advance(29_999);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
    expect(t.snapshot().state).toBe("ready");

    await advance(1);
    expect(t.snapshot()).toMatchObject({ state: "stale", data: "a", fetchedAt: NOW });
    expect(t.onChange).toHaveBeenCalledOnce();
  });

  it.each([
    [29_999, "ready"],
    [30_000, "stale"],
  ])("cache com idade de %i ms é %s", (age, state) => {
    const storage = createFakeStorage({
      [KEY]: JSON.stringify({ v: 1, fetchedAt: NOW - age, data: "c" }),
    });
    const t = setup({ cache: true, intervalMs: 30_000 }, storage);

    t.subscribe();

    expect(t.snapshot().state).toBe(state);
  });

  it("com fetchedAt no futuro é stale e busca na hora", () => {
    const storage = createFakeStorage({
      [KEY]: JSON.stringify({ v: 1, fetchedAt: NOW + 60_000, data: "c" }),
    });
    const t = setup({ cache: true }, storage);

    t.subscribe();

    expect(t.snapshot()).toMatchObject({ state: "stale", data: "c" });
    expect(t.fetcher).toHaveBeenCalledTimes(1);
  });
});

describe("erro", () => {
  it("sem dado anterior, a primeira falha dá error com data indefinido", async () => {
    const t = setup();
    t.subscribe();

    await t.fail();

    expect(t.snapshot()).toMatchObject({ state: "error", data: undefined, fetchedAt: undefined });
    expect(t.snapshot().error?.message).toBe("rede");
  });

  it("mantém o último dado, tenta de novo no intervalo e volta a ready", async () => {
    const t = setup();
    t.subscribe();
    await t.succeed("a");
    await advance(5_000);

    await t.fail();
    expect(t.snapshot()).toMatchObject({ state: "error", data: "a", fetchedAt: NOW });

    await advance(4_999);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(t.fetcher).toHaveBeenCalledTimes(3);
    expect(t.snapshot().state).toBe("error");

    await t.succeed("b");
    expect(t.snapshot()).toMatchObject({ state: "ready", data: "b", error: undefined });
  });

  it("segue em error depois que o dado passa do limite de velho", async () => {
    const t = setup();
    t.subscribe();
    await t.succeed("a");
    await advance(5_000);
    await t.fail();

    await advance(30_000);

    expect(t.snapshot().state).toBe("error");
  });

  it("status 500 do fetchJson vira error com HttpError", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    const t = setup({ fetcher: (signal) => fetchJson("/x", signal) });
    t.subscribe();

    await advance();

    expect(t.snapshot().state).toBe("error");
    expect(t.snapshot().error).toBeInstanceOf(HttpError);
  });

  it("fetcher que lança na hora vira error", async () => {
    const t = setup({
      fetcher: () => {
        throw new Error("síncrono");
      },
    });
    t.subscribe();

    await advance();

    expect(t.snapshot().state).toBe("error");
  });

  it.each([
    ["padrão", undefined, 15_000],
    ["próprio", 2_000, 2_000],
  ])("aborta no limite de tempo %s, inclusive", async (_, timeoutMs, limit) => {
    const t = setup({ timeoutMs });
    t.subscribe();

    await advance(limit - 1);
    expect(t.calls[0].signal.aborted).toBe(false);
    expect(t.snapshot().state).toBe("loading");

    await advance(1);
    expect(t.calls[0].signal.aborted).toBe(true);
    expect(t.snapshot().state).toBe("error");

    // Resultado atrasado não vale, e a próxima segue o intervalo.
    await t.succeed("tarde");
    expect(t.snapshot().data).toBeUndefined();
    await advance(5_000);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });
});

describe("sem autorização", () => {
  it.each([401, 403])(
    "status %i vira unauthorized e só o refresh tenta de novo",
    async (status) => {
      let response = new Response("", { status });
      vi.stubGlobal("fetch", async () => response);
      const fetcher = vi.fn((signal: AbortSignal) => fetchJson<string>("/x", signal));
      const t = setup({ fetcher });
      const handle = t.subscribe();
      await advance();

      expect(t.snapshot().state).toBe("unauthorized");
      expect(t.snapshot().error).toBeInstanceOf(UnauthorizedError);

      await advance(60_000);
      handle.setActive(false);
      expect(t.snapshot().state).toBe("unauthorized");
      handle.setActive(true);
      t.runtime.setPageVisible(false);
      t.runtime.setPageVisible(true);
      await advance(60_000);
      expect(fetcher).toHaveBeenCalledTimes(1);

      response = new Response(JSON.stringify("ok"), { status: 200 });
      t.runtime.refresh(t.source);
      await advance();
      expect(t.snapshot()).toMatchObject({ state: "ready", data: "ok" });
      await advance(5_000);
      expect(fetcher).toHaveBeenCalledTimes(3);
    },
  );

  it("vale mesmo com a fonte pausada, mantendo o dado", async () => {
    const t = setup();
    const handle = t.subscribe();
    await t.succeed("a");
    await advance(5_000);
    handle.setActive(false);

    await t.fail(new UnauthorizedError());

    expect(t.snapshot()).toMatchObject({ state: "unauthorized", data: "a" });
  });
});

describe("pausa", () => {
  it("fonte de painel fora da tela fica paused e não busca", async () => {
    const t = setup();
    t.subscribe(false);

    await advance(60_000);

    expect(t.snapshot().state).toBe("paused");
    expect(t.fetcher).not.toHaveBeenCalled();
  });

  it("ao voltar, busca na hora se o intervalo venceu, inclusive no limite", async () => {
    const t = setup();
    const handle = t.subscribe();
    await t.succeed();
    handle.setActive(false);
    await advance(5_000);
    expect(t.fetcher).toHaveBeenCalledTimes(1);

    handle.setActive(true);

    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });

  it("ao voltar antes do intervalo, espera o que falta", async () => {
    const t = setup();
    const handle = t.subscribe();
    await t.succeed();
    handle.setActive(false);
    await advance(2_000);

    handle.setActive(true);

    await advance(2_999);
    expect(t.fetcher).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });

  it("busca em andamento termina, guarda o dado e não agenda a próxima", async () => {
    const t = setup();
    const handle = t.subscribe();
    handle.setActive(false);
    expect(t.calls[0].signal.aborted).toBe(false);

    await t.succeed("a");

    expect(t.snapshot()).toMatchObject({ state: "paused", data: "a", fetchedAt: NOW });
    await advance(60_000);
    expect(t.fetcher).toHaveBeenCalledTimes(1);
  });

  it("paused vale sobre error, mantendo o dado", async () => {
    const t = setup();
    const handle = t.subscribe();
    await t.succeed("a");
    await advance(5_000);
    await t.fail();

    handle.setActive(false);

    expect(t.snapshot()).toMatchObject({ state: "paused", data: "a" });
  });

  it.each(["setPageVisible", "setPaused"] as const)("%s pausa e retoma tudo", async (method) => {
    const pause = (t: ReturnType<typeof setup>, value: boolean) =>
      method === "setPaused" ? t.runtime.setPaused(value) : t.runtime.setPageVisible(!value);
    const t = setup();
    t.subscribe();
    await t.succeed("a");

    pause(t, true);
    expect(t.snapshot()).toMatchObject({ state: "paused", data: "a" });
    await advance(2_000);
    pause(t, false);
    expect(t.snapshot().state).toBe("ready");
    await advance(2_999);
    expect(t.fetcher).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(t.fetcher).toHaveBeenCalledTimes(2);

    await t.succeed("b");
    pause(t, true);
    await advance(60_000);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
    pause(t, false);
    expect(t.fetcher).toHaveBeenCalledTimes(3);
  });

  it("a pausa global vale mesmo com a aba visível, e para assinante novo", () => {
    const t = setup();
    t.runtime.setPaused(true);
    t.runtime.setPageVisible(true);

    t.subscribe();

    expect(t.snapshot().state).toBe("paused");
    expect(t.fetcher).not.toHaveBeenCalled();
  });
});

describe("cache", () => {
  const cached = (age: number) =>
    createFakeStorage({ [KEY]: JSON.stringify({ v: 1, fetchedAt: NOW - age, data: "c" }) });

  it("grava a cada sucesso e um runtime novo abre com o dado", async () => {
    const t = setup({ cache: true });
    t.subscribe();
    await t.succeed("a");
    expect(JSON.parse(t.storage.getItem(KEY)!)).toEqual({ v: 1, fetchedAt: NOW, data: "a" });
    await advance(5_000);
    await t.succeed("b");
    expect(JSON.parse(t.storage.getItem(KEY)!)).toEqual({
      v: 1,
      fetchedAt: NOW + 5_000,
      data: "b",
    });

    const next = setup({ cache: true }, t.storage);
    next.subscribe();

    expect(next.snapshot()).toMatchObject({ state: "ready", data: "b", fetchedAt: NOW + 5_000 });
  });

  it("com cache mais novo que o intervalo, a busca espera o restante", async () => {
    const t = setup({ cache: true }, cached(2_000));
    t.subscribe();

    await advance(2_999);
    expect(t.fetcher).not.toHaveBeenCalled();
    await advance(1);
    expect(t.fetcher).toHaveBeenCalledTimes(1);
  });

  it("com cache velho, mostra o dado e busca na hora", () => {
    const t = setup({ cache: true }, cached(60_000));

    t.subscribe();

    expect(t.snapshot()).toMatchObject({ state: "stale", data: "c" });
    expect(t.fetcher).toHaveBeenCalledTimes(1);
  });

  it("em painel fora da tela, entra no retrato como paused", () => {
    const t = setup({ cache: true }, cached(1_000));

    t.subscribe(false);

    expect(t.snapshot()).toMatchObject({ state: "paused", data: "c" });
  });

  it("fonte sem cache não toca no Storage", async () => {
    const storage = cached(1_000);
    const spies = (["getItem", "setItem", "removeItem"] as const).map((name) =>
      vi.spyOn(storage, name),
    );
    const t = setup({ cache: false }, storage);
    t.subscribe();

    expect(t.snapshot()).toMatchObject({ state: "loading", data: undefined });
    await t.succeed("a");

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it("apaga a entrada inválida e segue sem ela", () => {
    const t = setup({ cache: true }, createFakeStorage({ [KEY]: "{" }));

    t.subscribe();

    expect(t.snapshot().state).toBe("loading");
    expect(t.storage.getItem(KEY)).toBeNull();
  });

  it("Storage que lança não muda os estados nem quebra a busca", async () => {
    const t = setup({ cache: true }, createBrokenStorage());
    t.subscribe();
    expect(t.snapshot().state).toBe("loading");

    await t.succeed("a");

    expect(t.snapshot()).toMatchObject({ state: "ready", data: "a" });
    await advance(5_000);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });
});

describe("leitura passiva (SPEC-93)", () => {
  it("sozinha, nunca busca", async () => {
    const t = setup();
    t.runtime.subscribePassive(t.source, t.onChange);

    await advance(60_000);

    expect(t.fetcher).not.toHaveBeenCalled();
    expect(t.snapshot().state).toBe("paused");
  });

  it("não muda o número de buscas da fonte visível nem da fora da tela", async () => {
    const visible = setup();
    const handle = visible.subscribe(true);
    await visible.succeed();
    await advance(20_000);
    const withoutPassive = visible.fetcher.mock.calls.length;
    handle.unsubscribe();

    const other = setup();
    other.subscribe(true);
    other.runtime.subscribePassive(other.source, vi.fn());
    await other.succeed();
    await advance(20_000);
    expect(other.fetcher.mock.calls.length).toBe(withoutPassive);

    const hidden = setup();
    hidden.subscribe(false);
    hidden.runtime.subscribePassive(hidden.source, vi.fn());
    await advance(20_000);
    expect(hidden.fetcher).not.toHaveBeenCalled();
  });

  it("lê o cache e avisa quando o retrato muda", async () => {
    const storage = createFakeStorage({
      [KEY]: JSON.stringify({ v: 1, fetchedAt: NOW - 1_000, data: "guardado" }),
    });
    const t = setup({ cache: true }, storage);
    const onPassive = vi.fn();
    t.runtime.subscribePassive(t.source, onPassive);
    expect(t.snapshot().data).toBe("guardado");

    t.subscribe(true);
    await advance(5_000);
    await t.succeed("novo");

    expect(t.snapshot().data).toBe("novo");
    expect(onPassive).toHaveBeenCalled();
  });

  it("solta a assinatura sem afetar a do painel", async () => {
    const t = setup();
    t.subscribe(true);
    const unsubscribe = t.runtime.subscribePassive(t.source, vi.fn());
    unsubscribe();
    await t.succeed();
    await advance(5_000);
    expect(t.fetcher).toHaveBeenCalledTimes(2);
  });
});
