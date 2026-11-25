import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchJson, HttpError, UnauthorizedError } from "./fetch-json";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(status: number, body: unknown = {}) {
  const fake = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fake);
  return fake;
}

describe("fetchJson", () => {
  it("devolve o JSON de uma resposta 200 e repassa o signal", async () => {
    const fake = stubFetch(200, { ok: 1 });
    const { signal } = new AbortController();

    await expect(fetchJson("/api/x", signal)).resolves.toEqual({ ok: 1 });
    expect(fake).toHaveBeenCalledWith("/api/x", { signal });
  });

  it.each([401, 403])("lança UnauthorizedError no status %i", async (status) => {
    stubFetch(status);

    await expect(fetchJson("/api/x", new AbortController().signal)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it("lança HttpError com o status nos outros erros", async () => {
    stubFetch(500);

    const error = await fetchJson("/api/x", new AbortController().signal).catch(
      (reason: HttpError) => reason,
    );

    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(500);
  });
});
