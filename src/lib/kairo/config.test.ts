// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { KairoError } from "./errors";
import { type KairoEnv, getKairoWebUrl, readKairoConfig } from "./config";

const TOKEN = "kairo-token-de-teste";

function expectNotConfigured(env: KairoEnv, variable: string) {
  let caught: unknown;
  try {
    readKairoConfig(env);
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(KairoError);
  expect((caught as KairoError).code).toBe("not_configured");
  expect((caught as KairoError).message).toContain(variable);
}

describe("readKairoConfig", () => {
  it("lê a URL e o token, sem a barra final da URL", () => {
    expect(
      readKairoConfig({ KAIRO_API_URL: "http://kairo.test/", KAIRO_API_TOKEN: TOKEN }),
    ).toEqual({ baseUrl: "http://kairo.test", token: TOKEN });
    expect(
      readKairoConfig({ KAIRO_API_URL: "https://kairo.test", KAIRO_API_TOKEN: TOKEN }),
    ).toEqual({ baseUrl: "https://kairo.test", token: TOKEN });
  });

  it.each([
    [{ KAIRO_API_TOKEN: TOKEN }, "KAIRO_API_URL"],
    [{ KAIRO_API_URL: "", KAIRO_API_TOKEN: TOKEN }, "KAIRO_API_URL"],
    [{ KAIRO_API_URL: "   ", KAIRO_API_TOKEN: TOKEN }, "KAIRO_API_URL"],
    [{ KAIRO_API_URL: "http://kairo.test" }, "KAIRO_API_TOKEN"],
    [{ KAIRO_API_URL: "http://kairo.test", KAIRO_API_TOKEN: "" }, "KAIRO_API_TOKEN"],
    [{ KAIRO_API_URL: "http://kairo.test", KAIRO_API_TOKEN: "  " }, "KAIRO_API_TOKEN"],
    [{ KAIRO_API_URL: "kairo.test", KAIRO_API_TOKEN: TOKEN }, "KAIRO_API_URL"],
    [{ KAIRO_API_URL: "ftp://kairo.test", KAIRO_API_TOKEN: TOKEN }, "KAIRO_API_URL"],
  ])("recusa %o com not_configured citando %s", (env, variable) => {
    expectNotConfigured(env, variable);
  });
});

describe("getKairoClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("importar o cliente sem as variáveis não lança", async () => {
    vi.stubEnv("KAIRO_API_URL", undefined);
    vi.stubEnv("KAIRO_API_TOKEN", undefined);
    vi.resetModules();
    await expect(import("@/lib/kairo/client")).resolves.toHaveProperty("getKairoClient");
  });

  it("sem as variáveis, lança not_configured só na chamada", async () => {
    vi.stubEnv("KAIRO_API_URL", undefined);
    vi.stubEnv("KAIRO_API_TOKEN", undefined);
    const { getKairoClient } = await import("@/lib/kairo/client");
    // O `vi.resetModules()` acima recarrega o módulo: confere pelo código, não pela classe.
    expect(() => getKairoClient()).toThrowError(
      expect.objectContaining({
        code: "not_configured",
        message: expect.stringContaining("KAIRO_API_URL"),
      }),
    );
  });

  it("com as variáveis, chama o kairo na URL sem a barra final", async () => {
    vi.stubEnv("KAIRO_API_URL", "http://kairo.test/");
    vi.stubEnv("KAIRO_API_TOKEN", TOKEN);
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ data: [], syncedAt: "2026-11-25T12:00:00.000Z" }), {
          status: 200,
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { getKairoClient } = await import("@/lib/kairo/client");

    await getKairoClient().listLists();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]).toContain("http://kairo.test/api/v1/listas");
  });
});

describe("getKairoWebUrl (SPEC-16, CA12)", () => {
  it("devolve a URL sem a / final, sem exigir o token", () => {
    expect(getKairoWebUrl({ KAIRO_API_URL: "http://kairo.test/" })).toBe("http://kairo.test");
    expect(getKairoWebUrl({ KAIRO_API_URL: " https://kairo.test/app " })).toBe(
      "https://kairo.test/app",
    );
  });

  it("devolve null quando a URL está ausente, vazia ou inválida", () => {
    for (const env of [
      {},
      { KAIRO_API_URL: "" },
      { KAIRO_API_URL: "   " },
      { KAIRO_API_URL: "kairo.test" },
      { KAIRO_API_URL: "ftp://kairo.test" },
    ]) {
      expect(getKairoWebUrl(env)).toBeNull();
    }
  });

  it("não lança quando o token falta", () => {
    expect(getKairoWebUrl({ KAIRO_API_URL: "http://kairo.test" })).toBe("http://kairo.test");
  });
});
