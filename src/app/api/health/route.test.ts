// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { checkDatabase } from "@/db/health";

import packageJson from "../../../../package.json";
import { GET } from "./route";

vi.mock("@/db/health", () => ({ checkDatabase: vi.fn() }));

const { version } = packageJson;

describe("GET /api/health", () => {
  it("devolve 200 com o banco no ar e a versão do app, sem cache", async () => {
    vi.mocked(checkDatabase).mockResolvedValue(true);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toStrictEqual({ status: "ok", database: "ok", version });
  });

  it("devolve 503 com o banco fora e a versão do app, sem cache", async () => {
    vi.mocked(checkDatabase).mockResolvedValue(false);

    const response = await GET();

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toStrictEqual({
      status: "error",
      database: "unavailable",
      version,
    });
  });
});
