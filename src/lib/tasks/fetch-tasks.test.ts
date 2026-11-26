import { afterEach, describe, expect, it, vi } from "vitest";

import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { fetchTasks, TasksFetchError, TasksUnauthorizedError } from "./fetch-tasks";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(status: number, body: string) {
  const fake = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal("fetch", fake);
  return fake;
}

const run = () => fetchTasks(new AbortController().signal);
const json = JSON.stringify;

describe("fetchTasks (CA5)", () => {
  it("busca /api/tasks com o signal e devolve o corpo", async () => {
    const body = { tasks: [], completedTruncated: false, syncedAt: "2026-11-26T12:00:00Z" };
    const fake = stubFetch(200, json(body));
    const { signal } = new AbortController();

    await expect(fetchTasks(signal)).resolves.toEqual(body);
    expect(fake).toHaveBeenCalledWith("/api/tasks", { signal });
  });

  it.each([
    [401, json({ error: "unauthorized" }), "session"],
    [401, "não é JSON", "session"],
    [403, json({ error: "kairo_unauthorized" }), "integration"],
    [403, json({ error: "forbidden" }), "session"],
    [403, "não é JSON", "session"],
  ])("status %i com %s é sem autorização de origem %s", async (status, body, origin) => {
    stubFetch(status, body);

    const error = await run().catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(TasksUnauthorizedError);
    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error).toMatchObject({ origin });
  });

  it.each([
    [503, json({ error: "kairo_not_configured" }), "not_configured"],
    [429, json({ error: "kairo_rate_limited" }), "rate_limited"],
    [502, json({ error: "kairo_unavailable" }), "unavailable"],
    [502, json({ error: "kairo_invalid_response" }), "invalid_response"],
    [500, json({ error: "internal" }), "internal"],
    [500, "<html>erro</html>", "unknown"],
    [500, json({ error: 1 }), "unknown"],
    [500, "null", "unknown"],
    [200, json({ tasks: "não é lista" }), "invalid_body"],
    [200, "não é JSON", "invalid_body"],
  ])("status %i com %s lança o código %s", async (status, body, code) => {
    stubFetch(status, body);

    const error = await run().catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(TasksFetchError);
    expect(error).toMatchObject({ code });
  });
});
