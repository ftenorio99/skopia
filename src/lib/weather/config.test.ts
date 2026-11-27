// @vitest-environment node
import { describe, expect, it } from "vitest";

import { DEFAULT_OPEN_METEO_URL, readOpenMeteoUrl } from "./config";
import { WeatherError } from "./errors";

describe("readOpenMeteoUrl (CA24)", () => {
  it("usa a API pública quando OPEN_METEO_URL está ausente ou vazia", () => {
    expect(readOpenMeteoUrl({})).toBe(DEFAULT_OPEN_METEO_URL);
    expect(readOpenMeteoUrl({ OPEN_METEO_URL: "   " })).toBe(DEFAULT_OPEN_METEO_URL);
  });

  it("usa a URL configurada sem a barra final", () => {
    expect(readOpenMeteoUrl({ OPEN_METEO_URL: "http://127.0.0.1:3102/" })).toBe(
      "http://127.0.0.1:3102",
    );
  });

  it.each(["nao-e-url", "ftp://open-meteo.com", "javascript:alert(1)"])(
    "recusa URL inválida %j com WeatherError(not_configured)",
    (url) => {
      expect(() => readOpenMeteoUrl({ OPEN_METEO_URL: url })).toThrow(WeatherError);
      try {
        readOpenMeteoUrl({ OPEN_METEO_URL: url });
      } catch (error) {
        expect((error as WeatherError).code).toBe("not_configured");
      }
    },
  );
});
