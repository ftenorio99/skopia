import { describe, expect, it } from "vitest";

import {
  MAX_ATTENTION_REPOS,
  isAttentionRepoList,
  parseAttentionReposText,
} from "./attention-repos";

describe("isAttentionRepoList (CA2)", () => {
  it("aceita até 10 dono/nome sem repetidos", () => {
    expect(isAttentionRepoList([])).toBe(true);
    expect(isAttentionRepoList(["ftenorio99/skopia", "a-b/c.d_e"])).toBe(true);
  });

  it.each([
    "texto",
    [1],
    ["sem-barra"],
    ["dono/.."],
    ["a/b", "A/B"],
    Array.from({ length: MAX_ATTENTION_REPOS + 1 }, (_, i) => `dono/r${i}`),
  ])("recusa %j", (value) => {
    expect(isAttentionRepoList(value)).toBe(false);
  });
});

describe("parseAttentionReposText (CA3)", () => {
  it("ignora linhas vazias e espaços e normaliza URLs do GitHub", () => {
    expect(
      parseAttentionReposText(
        "  ftenorio99/skopia  \n\n https://github.com/ftenorio99/kairo/issues \r\ngithub.com/dono/app.git\nwww.github.com/x/y?tab=1\n",
      ),
    ).toEqual({
      ok: true,
      value: ["ftenorio99/skopia", "ftenorio99/kairo", "dono/app", "x/y"],
    });
    expect(parseAttentionReposText("")).toEqual({ ok: true, value: [] });
    expect(parseAttentionReposText(" \n \n")).toEqual({ ok: true, value: [] });
  });

  it("recusa formato inválido, repetido sem diferenciar maiúsculas e mais de 10", () => {
    expect(parseAttentionReposText("só-o-dono")).toEqual({
      ok: false,
      reason: 'o repositório "só-o-dono" não está no formato dono/nome',
    });
    expect(parseAttentionReposText("dono/app\nhttps://github.com/Dono/App")).toEqual({
      ok: false,
      reason: 'o repositório "Dono/App" aparece mais de uma vez',
    });
    const eleven = Array.from({ length: 11 }, (_, i) => `dono/r${i}`).join("\n");
    expect(parseAttentionReposText(eleven)).toEqual({
      ok: false,
      reason: "a Central de Atenção acompanha no máximo 10 repositórios",
    });
  });
});
