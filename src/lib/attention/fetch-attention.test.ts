import { afterEach, describe, expect, it, vi } from "vitest";

import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { AttentionFetchError, AttentionUnauthorizedError, fetchAttention } from "./fetch-attention";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(status: number, body: string) {
  const fake = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal("fetch", fake);
  return fake;
}

const run = () => fetchAttention(new AbortController().signal);
const json = JSON.stringify;

describe("fetchAttention (CA9)", () => {
  it("busca /api/attention com o signal e devolve o retrato", async () => {
    const body = {
      fetchedAt: "2026-12-10T12:00:00Z",
      viewer: "eu",
      repos: [],
      items: [],
      rateLimit: null,
    };
    const fake = stubFetch(200, json(body));
    const { signal } = new AbortController();
    await expect(fetchAttention(signal)).resolves.toEqual(body);
    expect(fake).toHaveBeenCalledWith("/api/attention", { signal });
  });

  it.each([
    [401, json({ error: "unauthorized" }), "session"],
    [403, json({ error: "github_unauthorized" }), "integration"],
    [403, json({ error: "outra" }), "session"],
  ])("%i %s → sem autorização com origem %s", async (status, body, origin) => {
    stubFetch(status, body);
    const error = await run().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error).toBeInstanceOf(AttentionUnauthorizedError);
    expect((error as AttentionUnauthorizedError).origin).toBe(origin);
  });

  it("os outros erros viram código sem o prefixo, com a espera do limite", async () => {
    stubFetch(429, json({ error: "github_rate_limited", retryAfterSeconds: 42 }));
    const limited = (await run().catch((e: unknown) => e)) as AttentionFetchError;
    expect(limited).toBeInstanceOf(AttentionFetchError);
    expect(limited.code).toBe("rate_limited");
    expect(limited.retryAfterSeconds).toBe(42);

    stubFetch(503, json({ error: "github_not_configured" }));
    expect(((await run().catch((e: unknown) => e)) as AttentionFetchError).code).toBe(
      "not_configured",
    );
    stubFetch(500, json({ error: "internal" }));
    expect(((await run().catch((e: unknown) => e)) as AttentionFetchError).code).toBe("internal");
    stubFetch(502, "não é JSON");
    expect(((await run().catch((e: unknown) => e)) as AttentionFetchError).code).toBe("unknown");
    stubFetch(200, json({ items: [] }));
    expect(((await run().catch((e: unknown) => e)) as AttentionFetchError).code).toBe(
      "invalid_body",
    );
  });
});
