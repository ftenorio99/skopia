import { describe, expect, it } from "vitest";

import { createBrokenStorage, createFakeStorage } from "@/test/fake-storage";

import { cacheKey, clearAllCache, readCache, removeOtherUsersCache, writeCache } from "./cache";

const KEY = cacheKey("A", "tasks");

function keysOf(storage: Storage) {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)).sort();
}

describe("cache de leitura", () => {
  it("monta a chave com o prefixo, o usuário e a fonte", () => {
    expect(KEY).toBe("skopia:cache:A:tasks");
  });

  it("grava e lê a entrada na versão 1", () => {
    const storage = createFakeStorage();

    writeCache(storage, KEY, { fetchedAt: 10, data: [1] });

    expect(JSON.parse(storage.getItem(KEY)!)).toEqual({ v: 1, fetchedAt: 10, data: [1] });
    expect(readCache(storage, KEY)).toEqual({ fetchedAt: 10, data: [1] });
  });

  it.each([
    ["JSON quebrado", "{"],
    ["null", "null"],
    ["v 2", '{"v":2,"fetchedAt":1,"data":1}'],
    ["fetchedAt texto", '{"v":1,"fetchedAt":"1","data":1}'],
    ["fetchedAt infinito", '{"v":1,"fetchedAt":1e999,"data":1}'],
    ["sem data", '{"v":1,"fetchedAt":1}'],
  ])("ignora e apaga a entrada inválida: %s", (_, raw) => {
    const storage = createFakeStorage({ [KEY]: raw });

    expect(readCache(storage, KEY)).toBeNull();
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("não lança com o Storage quebrado ou ausente", () => {
    for (const storage of [createBrokenStorage(), null]) {
      expect(readCache(storage, KEY)).toBeNull();
      expect(() => writeCache(storage, KEY, { fetchedAt: 1, data: 1 })).not.toThrow();
      expect(() => removeOtherUsersCache(storage, "A")).not.toThrow();
      expect(() => clearAllCache(storage)).not.toThrow();
    }
  });

  const seeded = () =>
    createFakeStorage({
      "skopia:cache:A:tasks": "1",
      "skopia:cache:B:tasks": "1",
      "skopia:cache:B:agenda": "1",
      "skopia:cache:AB:tasks": "1",
      "skopia:theme": "dark",
      outra: "1",
    });

  it("apaga só o cache dos outros usuários", () => {
    const storage = seeded();

    removeOtherUsersCache(storage, "A");

    expect(keysOf(storage)).toEqual(["outra", "skopia:cache:A:tasks", "skopia:theme"]);
  });

  it("apaga todo o cache e não toca nas chaves fora do prefixo", () => {
    const storage = seeded();

    clearAllCache(storage);

    expect(keysOf(storage)).toEqual(["outra", "skopia:theme"]);
  });
});
