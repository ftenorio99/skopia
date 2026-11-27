import "server-only";

export type WeatherErrorCode =
  | "not_configured"
  | "rate_limited"
  | "unavailable"
  | "invalid_response";

const MESSAGES: Record<WeatherErrorCode, string> = {
  not_configured: "O clima não está configurado.",
  rate_limited: "Limite do Open-Meteo atingido.",
  unavailable: "O Open-Meteo não respondeu.",
  invalid_response: "Resposta inesperada do Open-Meteo.",
};

export class WeatherError extends Error {
  readonly code: WeatherErrorCode;

  constructor(code: WeatherErrorCode) {
    super(MESSAGES[code]);
    this.name = "WeatherError";
    this.code = code;
  }
}
