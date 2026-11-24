import { expect, test } from "vitest";
import { GET } from "./route";

test("GET /api/health devolve 200 com status ok e sem cache", async () => {
  const response = GET();

  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ok" });
});
