// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKairoClient } from "./client";
import { KairoError } from "./errors";
import type { KairoErrorCode } from "./types";

const BASE = "http://kairo.test";
const TOKEN = "kairo-token-de-teste-9f3a";
const SYNCED_AT = "2026-11-25T12:00:00.000Z";

const EVENT = {
  id: "ev-1",
  title: "Reunião",
  description: null,
  location: null,
  allDay: false,
  startDate: "2026-11-10",
  startTime: "09:00",
  endDate: "2026-11-10",
  endTime: "10:00",
  repeat: null,
  repeatUntil: null,
  occurrenceDate: "2026-11-10",
  createdAt: "2026-11-01T12:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
  deletedAt: null,
};

const TASK = {
  id: "t-1",
  title: "Pagar conta",
  description: null,
  dueDate: "2026-11-12",
  dueTime: null,
  listId: null,
  repeat: null,
  repeatUntil: null,
  completedAt: null,
  createdAt: "2026-11-01T12:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
  deletedAt: null,
};

const LIST = {
  id: "l-1",
  name: "Casa",
  createdAt: "2026-11-01T12:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
  deletedAt: null,
};

// Todo KairoError produzido nos testes passa por aqui, para o CA12 conferir o token.
const producedErrors: KairoError[] = [];

type FetchCall = { url: string; init: RequestInit };

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function setup(respond: (call: FetchCall) => Response | Promise<Response>, timeoutMs?: number) {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init: init ?? {} };
    calls.push(call);
    return respond(call);
  });
  const client = createKairoClient({
    baseUrl: BASE,
    token: TOKEN,
    fetch: fetchMock as unknown as typeof fetch,
    timeoutMs,
  });
  return { client, calls, fetchMock };
}

// `fetch` que só termina quando o signal aborta, como o `fetch` real.
function hangingFetch(call: FetchCall): Promise<Response> {
  return new Promise((_, reject) => {
    const signal = call.init.signal!;
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

async function expectKairoError(
  promise: Promise<unknown>,
  code: KairoErrorCode,
  fields: Partial<Pick<KairoError, "status" | "retryAfterSeconds" | "detail">> = {},
) {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(KairoError);
  const error = caught as KairoError;
  producedErrors.push(error);
  expect(error.code).toBe(code);
  for (const [key, value] of Object.entries(fields)) {
    expect(error[key as keyof typeof fields]).toBe(value);
  }
  return error;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("chamadas (CA3, CA4)", () => {
  it("listEvents faz GET em /eventos com inicio e fim, Bearer, no-store e sem desde", async () => {
    const { client, calls } = setup(() =>
      json({ data: [EVENT], syncedAt: SYNCED_AT, changedEventIds: ["ev-1"] }),
    );

    const page = await client.listEvents({ start: "2026-11-01", end: "2026-11-30" });

    expect(calls).toHaveLength(1);
    const { url, init } = calls[0];
    expect(url).toBe(`${BASE}/api/v1/eventos?inicio=2026-11-01&fim=2026-11-30`);
    expect(url).not.toContain("desde");
    expect(init.method).toBe("GET");
    expect(init.headers).toEqual({
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/json",
    });
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("manual");
    expect(page).toEqual({ data: [EVENT], syncedAt: SYNCED_AT });
    expect(page).not.toHaveProperty("changedEventIds");
  });

  it("listTasks faz GET em /tarefas sem parâmetros", async () => {
    const { client, calls } = setup(() => json({ data: [TASK], syncedAt: SYNCED_AT }));

    const page = await client.listTasks();

    expect(calls[0].url).toBe(`${BASE}/api/v1/tarefas`);
    expect(page).toEqual({ data: [TASK], syncedAt: SYNCED_AT });
  });

  it("listTaskOccurrences faz GET em /tarefas com o intervalo e devolve o virtual", async () => {
    const items = [
      { ...TASK, virtual: false },
      { ...TASK, id: "t-1:2026-11-19", virtual: true },
    ];
    const { client, calls } = setup(() => json({ data: items, syncedAt: SYNCED_AT }));

    const page = await client.listTaskOccurrences({ start: "2026-11-01", end: "2026-11-30" });

    expect(calls[0].url).toBe(`${BASE}/api/v1/tarefas?inicio=2026-11-01&fim=2026-11-30`);
    expect(page.data.map((item) => item.virtual)).toEqual([false, true]);
    expect(page.data).toEqual(items);
  });

  it("listLists faz GET em /listas, mantendo a ordem do kairo", async () => {
    const lists = [LIST, { ...LIST, id: "l-2", name: "Trabalho" }];
    const { client, calls } = setup(() => json({ data: lists, syncedAt: SYNCED_AT }));

    const page = await client.listLists();

    expect(calls[0].url).toBe(`${BASE}/api/v1/listas`);
    expect(page.data).toEqual(lists);
  });
});

describe("intervalo (CA5)", () => {
  const methods = ["listEvents", "listTaskOccurrences"] as const;

  describe.each(methods)("%s", (method) => {
    it.each([
      ["mesma data", "2026-11-10", "2026-11-10"],
      ["366 dias", "2026-01-01", "2027-01-02"],
    ])("aceita %s", async (_, start, end) => {
      const { client, fetchMock } = setup(() => json({ data: [], syncedAt: SYNCED_AT }));
      await expect(client[method]({ start, end })).resolves.toEqual({
        data: [],
        syncedAt: SYNCED_AT,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["367 dias", "2026-01-01", "2027-01-03"],
      ["fim antes do início", "2026-11-10", "2026-11-09"],
      ["data inexistente", "2026-02-30", "2026-03-01"],
      ["fim inexistente", "2026-02-01", "2026-02-30"],
      ["formato sem zeros", "2026-1-5", "2026-01-10"],
      ["texto vazio", "", "2026-01-10"],
      ["fim vazio", "2026-01-10", ""],
    ])("recusa %s sem chamar o fetch", async (_, start, end) => {
      const { client, fetchMock } = setup(() => json({ data: [], syncedAt: SYNCED_AT }));
      await expectKairoError(client[method]({ start, end }), "invalid_request", {
        status: null,
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});

describe("erros do kairo", () => {
  it.each([401, 403])("%i dá unauthorized (CA6)", async (status) => {
    const { client } = setup(() =>
      json({ error: "unauthorized", message: "Token inválido." }, { status }),
    );
    await expectKairoError(client.listLists(), "unauthorized", { status });
  });

  it("429 com Retry-After dá rate_limited com os segundos, sem repetir (CA7)", async () => {
    const { client, fetchMock } = setup(() =>
      json(
        { error: "rate_limited", message: "Limite." },
        { status: 429, headers: { "Retry-After": "42" } },
      ),
    );
    await expectKairoError(client.listTasks(), "rate_limited", {
      status: 429,
      retryAfterSeconds: 42,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["ausente", undefined],
    ["negativo", "-1"],
    ["não numérico", "abc"],
  ])("429 com Retry-After %s dá retryAfterSeconds null (CA7)", async (_, retryAfter) => {
    const headers: Record<string, string> = retryAfter ? { "Retry-After": retryAfter } : {};
    const { client, fetchMock } = setup(() =>
      json({ error: "rate_limited", message: "Limite." }, { status: 429, headers }),
    );
    await expectKairoError(client.listTasks(), "rate_limited", { retryAfterSeconds: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("400 dá invalid_request com o message do kairo em detail (CA8)", async () => {
    const { client } = setup(() =>
      json({ error: "invalid_request", message: "X" }, { status: 400 }),
    );
    await expectKairoError(
      client.listEvents({ start: "2026-11-01", end: "2026-11-30" }),
      "invalid_request",
      { status: 400, detail: "X" },
    );
  });

  it("400 com corpo que não é JSON dá detail null (CA8)", async () => {
    const { client } = setup(() => new Response("Bad Request", { status: 400 }));
    await expectKairoError(client.listLists(), "invalid_request", {
      status: 400,
      detail: null,
    });
  });

  it("fetch que rejeita dá unavailable sem status (CA9)", async () => {
    const { client } = setup(() => {
      throw new TypeError("fetch failed");
    });
    await expectKairoError(client.listLists(), "unavailable", { status: null });
  });

  it.each([500, 503])("%i dá unavailable com o status (CA9)", async (status) => {
    const { client } = setup(() => new Response("erro", { status }));
    await expectKairoError(client.listLists(), "unavailable", { status });
  });

  it("tempo limite de 10 s: pendente em 9 999 ms e unavailable em 10 000 ms (CA9)", async () => {
    vi.useFakeTimers();
    const { client, calls } = setup(hangingFetch, 10_000);
    let settled = false;
    const promise = client.listLists();
    promise.then(
      () => (settled = true),
      () => (settled = true),
    );
    const assertion = expectKairoError(promise, "unavailable", { status: null });

    await vi.advanceTimersByTimeAsync(9_999);
    expect(settled).toBe(false);
    expect(calls[0].init.signal!.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await assertion;
    expect(settled).toBe(true);
    expect(calls[0].init.signal!.aborted).toBe(true);
  });

  it("usa 10 s de tempo limite por padrão (CA9)", async () => {
    vi.useFakeTimers();
    const { client } = setup(hangingFetch);
    const assertion = expectKairoError(client.listTasks(), "unavailable", { status: null });
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
  });

  it.each([301, 404, 405])("%i dá invalid_response com o status (CA10)", async (status) => {
    const { client } = setup(() => new Response(null, { status }));
    await expectKairoError(client.listLists(), "invalid_response", { status });
  });

  it.each([
    ["HTML", "<html>"],
    ["data que não é array", JSON.stringify({ data: {} })],
    ["sem syncedAt", JSON.stringify({ data: [] })],
    ["item sem id", JSON.stringify({ data: [{ title: "a" }], syncedAt: SYNCED_AT })],
    ["item que não é objeto", JSON.stringify({ data: ["a"], syncedAt: SYNCED_AT })],
    ["id que não é texto", JSON.stringify({ data: [{ id: 1 }], syncedAt: SYNCED_AT })],
  ])("200 com %s dá invalid_response (CA10)", async (_, body) => {
    const { client } = setup(() => new Response(body, { status: 200 }));
    await expectKairoError(client.listLists(), "invalid_response", { status: 200 });
  });
});

describe("abort de quem chamou (CA11)", () => {
  it("signal já abortado rejeita com o motivo, sem chamar o fetch", async () => {
    const { client, fetchMock } = setup(() => json({ data: [], syncedAt: SYNCED_AT }));
    const controller = new AbortController();
    const reason = new Error("cancelado antes");
    controller.abort(reason);

    await expect(client.listLists({ signal: controller.signal })).rejects.toBe(reason);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("abort durante a chamada rejeita com o motivo e aborta o signal do fetch", async () => {
    const { client, calls } = setup(hangingFetch);
    const controller = new AbortController();
    const reason = new Error("cancelado durante");

    const promise = client.listEvents(
      { start: "2026-11-01", end: "2026-11-30" },
      { signal: controller.signal },
    );
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    controller.abort(reason);

    let caught: unknown;
    try {
      await promise;
    } catch (error) {
      caught = error;
    }
    expect(caught).toBe(reason);
    expect(caught).not.toBeInstanceOf(KairoError);
    expect(calls[0].init.signal!.aborted).toBe(true);
  });
});

describe("token fora das mensagens (CA12)", () => {
  it("nenhum erro produzido acima contém o token", () => {
    const codes = new Set(producedErrors.map((error) => error.code));
    expect([...codes].sort()).toEqual(
      ["invalid_request", "invalid_response", "rate_limited", "unauthorized", "unavailable"].sort(),
    );
    for (const error of producedErrors) {
      expect(error.message).not.toContain(TOKEN);
      expect(String(error)).not.toContain(TOKEN);
      expect(JSON.stringify(error)).not.toContain(TOKEN);
    }
  });

  it("o not_configured também não contém o token", async () => {
    const { readKairoConfig } = await import("./config");
    for (const env of [
      { KAIRO_API_TOKEN: TOKEN },
      { KAIRO_API_URL: "ftp://kairo.test", KAIRO_API_TOKEN: TOKEN },
      { KAIRO_API_URL: `kairo.test/${TOKEN}`, KAIRO_API_TOKEN: TOKEN },
    ]) {
      let caught: unknown;
      try {
        readKairoConfig(env);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(KairoError);
      const error = caught as KairoError;
      expect(error.code).toBe("not_configured");
      expect(error.message).not.toContain(TOKEN);
      expect(String(error)).not.toContain(TOKEN);
      expect(JSON.stringify(error)).not.toContain(TOKEN);
    }
  });
});
