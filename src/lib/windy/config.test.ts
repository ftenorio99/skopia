import { describe, expect, it } from "vitest";

import {
  DEFAULT_WINDY_EMBED_URL,
  WindyConfigError,
  buildWindyCspFrameSrc,
  buildWindyEmbedUrl,
  buildWindyExternalUrl,
  readWindyEmbedUrl,
} from "./config";

describe("readWindyEmbedUrl", () => {
  it("usa a URL oficial HTTPS do Windy quando WINDY_EMBED_URL está ausente ou vazia", () => {
    expect(readWindyEmbedUrl({})).toBe(DEFAULT_WINDY_EMBED_URL);
    expect(readWindyEmbedUrl({ WINDY_EMBED_URL: "   " })).toBe(DEFAULT_WINDY_EMBED_URL);
  });

  it("aceita a URL oficial HTTPS em produção", () => {
    expect(
      readWindyEmbedUrl({
        NODE_ENV: "production",
        WINDY_EMBED_URL: DEFAULT_WINDY_EMBED_URL,
      }),
    ).toBe(DEFAULT_WINDY_EMBED_URL);
  });

  it("aceita endpoint loopback HTTP exclusivamente em ambiente de teste controlado", () => {
    expect(
      readWindyEmbedUrl({
        NODE_ENV: "test",
        WINDY_EMBED_URL: "http://127.0.0.1:3103/embed.html",
      }),
    ).toBe("http://127.0.0.1:3103/embed.html");

    expect(
      readWindyEmbedUrl({
        NODE_ENV: "production",
        E2E_TEST: "1",
        WINDY_EMBED_URL: "http://localhost:3103/embed.html",
      }),
    ).toBe("http://localhost:3103/embed.html");
  });

  it("rejeita HTTP em produção e origens inesperadas (testes negativos A1)", () => {
    for (const bad of [
      "http://127.0.0.1:3103/embed.html",
      "http://localhost:3103/embed.html",
      "http://embed.windy.com/embed.html",
      "https://evil.example/embed.html",
      "https://embed.windy.com/outro.html",
      "javascript:alert(1)",
      "not-a-url",
    ]) {
      expect(() => readWindyEmbedUrl({ NODE_ENV: "production", WINDY_EMBED_URL: bad })).toThrow(
        WindyConfigError,
      );
    }
  });

  it("rejeita origens externas arbitrárias mesmo em ambiente de teste", () => {
    expect(() =>
      readWindyEmbedUrl({
        NODE_ENV: "test",
        WINDY_EMBED_URL: "https://evil.example/embed.html",
      }),
    ).toThrow(WindyConfigError);
  });

  it("rejeita URL com mesma origem do skopia (evita bypass de sandbox)", () => {
    expect(() =>
      readWindyEmbedUrl({
        NODE_ENV: "test",
        BETTER_AUTH_URL: "http://127.0.0.1:3100",
        WINDY_EMBED_URL: "http://127.0.0.1:3100/fake-embed",
      }),
    ).toThrow(WindyConfigError);
  });

  it("rejeita credenciais, query params ou fragmentos na URL base", () => {
    for (const bad of [
      "https://user:pass@embed.windy.com/embed.html",
      "https://embed.windy.com/embed.html?overlay=rain",
      "https://embed.windy.com/embed.html#hash",
    ]) {
      expect(() => readWindyEmbedUrl({ NODE_ENV: "test", WINDY_EMBED_URL: bad })).toThrow(
        WindyConfigError,
      );
    }
  });
});

describe("buildWindyCspFrameSrc", () => {
  it("retorna apenas a origem oficial em produção e a origem validada em teste controlado", () => {
    expect(buildWindyCspFrameSrc({ NODE_ENV: "production" })).toBe("https://embed.windy.com");
    expect(
      buildWindyCspFrameSrc({
        NODE_ENV: "production",
        E2E_TEST: "1",
        WINDY_EMBED_URL: "http://127.0.0.1:3103/embed.html",
      }),
    ).toBe("http://127.0.0.1:3103");
  });
});

describe("buildWindyEmbedUrl e buildWindyExternalUrl", () => {
  it("monta os parâmetros esperados com camada inicial wind", () => {
    const url = new URL(
      buildWindyEmbedUrl(DEFAULT_WINDY_EMBED_URL, { latitude: -15.79, longitude: -47.88 }),
    );
    expect(url.origin + url.pathname).toBe(DEFAULT_WINDY_EMBED_URL);
    expect(url.searchParams.get("lat")).toBe("-15.79");
    expect(url.searchParams.get("lon")).toBe("-47.88");
    expect(url.searchParams.get("detailLat")).toBe("-15.79");
    expect(url.searchParams.get("detailLon")).toBe("-47.88");
    expect(url.searchParams.get("overlay")).toBe("wind");
    expect(url.searchParams.get("product")).toBe("ecmwf");
    expect(url.searchParams.get("level")).toBe("surface");
    expect(url.searchParams.get("zoom")).toBe("8");
    expect(url.searchParams.get("type")).toBe("map");

    expect(buildWindyExternalUrl({ latitude: -15.79, longitude: -47.88 })).toBe(
      "https://www.windy.com/-15.79/-47.88",
    );
  });

  it("rejeita coordenadas inválidas (NaN, Infinity ou fora de faixa)", () => {
    for (const coords of [
      { latitude: Number.NaN, longitude: 0 },
      { latitude: 0, longitude: Number.POSITIVE_INFINITY },
      { latitude: -91, longitude: 0 },
      { latitude: 91, longitude: 0 },
      { latitude: 0, longitude: -181 },
      { latitude: 0, longitude: 181 },
    ]) {
      expect(() => buildWindyEmbedUrl(DEFAULT_WINDY_EMBED_URL, coords)).toThrow(WindyConfigError);
      expect(() => buildWindyExternalUrl(coords)).toThrow(WindyConfigError);
    }
  });
});
