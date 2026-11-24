// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { advancedOptions } from "./index";

describe("advancedOptions", () => {
  it("sem AUTH_IP_HEADER (ausente ou vazia), não passa a opção", () => {
    expect(advancedOptions(undefined)).toBeUndefined();
    expect(advancedOptions("")).toBeUndefined();
    expect(advancedOptions("   ")).toBeUndefined();
  });

  it("com AUTH_IP_HEADER, conta pelo cabeçalho indicado", () => {
    expect(advancedOptions(" x-real-ip ")).toEqual({
      ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    });
  });
});

describe("getAuth", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("não falha na importação e explica o erro quando falta BETTER_AUTH_SECRET", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", undefined);

    const { getAuth } = await import("./index");

    expect(() => getAuth()).toThrow(
      "BETTER_AUTH_SECRET não definida: copie .env.example para .env",
    );
  });
});
