// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/create-user", () => ({ createOrResetUser: vi.fn() }));

import { readUserInput } from "./create-user";

// O Next exige NODE_ENV no tipo do ProcessEnv; os testes só passam as variáveis do script.
const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;

describe("readUserInput", () => {
  it("devolve o e-mail e a senha com as duas variáveis presentes", () => {
    expect(
      readUserInput(
        env({ SKOPIA_USER_EMAIL: "eu@exemplo.com", SKOPIA_USER_PASSWORD: "senha-bem-longa" }),
      ),
    ).toEqual({ email: "eu@exemplo.com", password: "senha-bem-longa" });
  });

  it.each([
    [{ SKOPIA_USER_PASSWORD: "senha-bem-longa" }, "SKOPIA_USER_EMAIL"],
    [{ SKOPIA_USER_EMAIL: "", SKOPIA_USER_PASSWORD: "senha-bem-longa" }, "SKOPIA_USER_EMAIL"],
    [{ SKOPIA_USER_EMAIL: "eu@exemplo.com" }, "SKOPIA_USER_PASSWORD"],
    [{ SKOPIA_USER_EMAIL: "eu@exemplo.com", SKOPIA_USER_PASSWORD: "" }, "SKOPIA_USER_PASSWORD"],
    [{}, "SKOPIA_USER_EMAIL"],
  ])("recusa %o citando %s", (values, variable) => {
    expect(() => readUserInput(env(values))).toThrow(variable);
  });
});
