// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { createGitHubClient } from "./client";
import { GitHubError } from "./errors";

const TOKEN = "github-token-de-teste";
const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function setup(response: Response | (() => Promise<Response>)) {
  const fetchMock = vi.fn(
    typeof response === "function" ? response : () => Promise.resolve(response),
  );
  const client = createGitHubClient({
    apiUrl: "http://github.test",
    token: TOKEN,
    fetch: fetchMock as unknown as typeof fetch,
    now: () => NOW,
  });
  return { client, fetchMock };
}

async function codeOf(promise: Promise<unknown>): Promise<GitHubError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(GitHubError);
    expect((error as GitHubError).message).not.toContain(TOKEN);
    return error as GitHubError;
  }
  throw new Error("esperava um GitHubError");
}

afterEach(() => {
  vi.useRealTimers();
});

describe("createGitHubClient", () => {
  it("faz um POST /graphql com Bearer, só a consulta e as variáveis (CA2)", async () => {
    const { client, fetchMock } = setup(jsonResponse({ data: { viewer: { login: "eu" } } }));
    const result = await client.query("query { viewer { login } }", { a: 1 });

    expect(result).toEqual({ data: { viewer: { login: "eu" } }, errors: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://github.test/graphql");
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("manual");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    expect(JSON.parse(init.body as string)).toEqual({
      query: "query { viewer { login } }",
      variables: { a: 1 },
    });
  });

  it("recusa mutation e subscription sem chamar o GitHub (CA2)", async () => {
    const { client, fetchMock } = setup(jsonResponse({ data: {} }));
    expect((await codeOf(client.query("mutation { addStar }", {}))).code).toBe("invalid_request");
    expect((await codeOf(client.query("subscription { x }", {}))).code).toBe("invalid_request");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("devolve os erros parciais por caminho", async () => {
    const { client } = setup(
      jsonResponse({
        data: { r0: null, r1: { nameWithOwner: "a/b" } },
        errors: [{ type: "NOT_FOUND", path: ["r0"], message: "não achou" }],
      }),
    );
    const result = await client.query("query { x }", {});
    expect(result.errors).toEqual([{ type: "NOT_FOUND", path: ["r0"] }]);
  });

  it("401 é unauthorized; 403 sem limite também (CA9)", async () => {
    expect(
      (await codeOf(setup(new Response("", { status: 401 })).client.query("query{}", {}))).code,
    ).toBe("unauthorized");
    expect(
      (await codeOf(setup(new Response("", { status: 403 })).client.query("query{}", {}))).code,
    ).toBe("unauthorized");
  });

  it("403 com x-ratelimit-remaining 0 é rate_limited com a espera do reset (CA9)", async () => {
    const reset = NOW / 1000 + 120;
    const error = await codeOf(
      setup(
        new Response("", {
          status: 403,
          headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(reset) },
        }),
      ).client.query("query{}", {}),
    );
    expect(error.code).toBe("rate_limited");
    expect(error.retryAfterSeconds).toBe(120);
  });

  it("429 com retry-after é rate_limited (CA9)", async () => {
    const error = await codeOf(
      setup(new Response("", { status: 429, headers: { "retry-after": "30" } })).client.query(
        "query{}",
        {},
      ),
    );
    expect(error.code).toBe("rate_limited");
    expect(error.retryAfterSeconds).toBe(30);
  });

  it("erro GraphQL RATE_LIMITED é rate_limited", async () => {
    const error = await codeOf(
      setup(jsonResponse({ data: null, errors: [{ type: "RATE_LIMITED" }] })).client.query(
        "query{}",
        {},
      ),
    );
    expect(error.code).toBe("rate_limited");
  });

  it("400 e 422 são invalid_request; 5xx e rede são unavailable (CA9)", async () => {
    expect(
      (await codeOf(setup(new Response("", { status: 422 })).client.query("query{}", {}))).code,
    ).toBe("invalid_request");
    expect(
      (await codeOf(setup(new Response("", { status: 502 })).client.query("query{}", {}))).code,
    ).toBe("unavailable");
    expect(
      (await codeOf(setup(() => Promise.reject(new TypeError("rede"))).client.query("query{}", {})))
        .code,
    ).toBe("unavailable");
  });

  it("JSON sem data, ou corpo que não é JSON, é invalid_response (CA9)", async () => {
    expect(
      (await codeOf(setup(jsonResponse({ errors: [] })).client.query("query{}", {}))).code,
    ).toBe("invalid_response");
    expect((await codeOf(setup(new Response("<html>")).client.query("query{}", {}))).code).toBe(
      "invalid_response",
    );
    expect(
      (await codeOf(setup(new Response("", { status: 302 })).client.query("query{}", {}))).code,
    ).toBe("invalid_response");
  });

  it("tempo limite é unavailable (CA9)", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("abortado")));
        }),
    );
    const slow = createGitHubClient({
      apiUrl: "http://github.test",
      token: TOKEN,
      fetch: fetchMock as unknown as typeof fetch,
      timeoutMs: 1000,
    });
    const pending = slow.query("query{}", {});
    const assertion = codeOf(pending);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await assertion).code).toBe("unavailable");
  });

  it("o abort de quem chamou rejeita com o motivo dele", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("abortado")));
        }),
    );
    const client = createGitHubClient({
      apiUrl: "http://github.test",
      token: TOKEN,
      fetch: fetchMock as unknown as typeof fetch,
    });
    const pending = client.query("query{}", {}, { signal: controller.signal });
    const reason = new Error("motivo");
    controller.abort(reason);
    await expect(pending).rejects.toBe(reason);
  });
});
