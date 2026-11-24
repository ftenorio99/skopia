import { afterAll, describe, expect, it, vi } from "vitest";

import { createDb } from "@/db";
import { checkDatabase } from "@/db/health";

describe("checkDatabase", () => {
  const closedPort = createDb("postgres://skopia:segredo-na-url@127.0.0.1:1/skopia");

  afterAll(async () => {
    await closedPort.$client.end();
  });

  it("devolve true com o banco de teste no ar", async () => {
    await expect(checkDatabase()).resolves.toBe(true);
  });

  it("devolve false, sem lançar, com o banco fora, e não registra a URL", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(checkDatabase(closedPort)).resolves.toBe(false);
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("segredo-na-url");

    log.mockRestore();
  });
});
