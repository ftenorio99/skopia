// Acesso dos testes ao Open-Meteo falso (e2e/fake-open-meteo.ts), sem rede externa.

export const OPEN_METEO_PORT = 3102;
export const OPEN_METEO_URL = `http://127.0.0.1:${OPEN_METEO_PORT}`;

export type OpenMeteoForecast = {
  current: { temperature_2m: number; weather_code: number };
  daily: {
    time: string[];
    weather_code: (number | null)[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
  };
};

export type OpenMeteoState = {
  // Quando presente, /v1/forecast responde este status de falha.
  status?: number;
  // Previsão por latitude (como o app manda na query); sem entrada, vale a padrão.
  forecasts?: Record<string, OpenMeteoForecast>;
};

export type OpenMeteoCall = {
  method: string;
  path: string;
  query: string;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
};

async function control(path: string, init?: RequestInit) {
  const response = await fetch(`${OPEN_METEO_URL}/__control/${path}`, init);
  if (!response.ok) throw new Error(`Open-Meteo falso: ${path} respondeu ${response.status}`);
  return response;
}

// Substitui o estado inteiro; o registro de chamadas continua.
export async function setOpenMeteoState(state: OpenMeteoState) {
  await control("state", { method: "POST", body: JSON.stringify(state) });
}

export async function openMeteoCalls(): Promise<OpenMeteoCall[]> {
  return (await control("calls")).json() as Promise<OpenMeteoCall[]>;
}

export async function resetOpenMeteo() {
  await control("reset", { method: "POST" });
}

const DEFAULT_DAYS = [
  { date: "2026-01-15", code: 2, min: 18, max: 30 },
  { date: "2026-01-16", code: 0, min: 19, max: 31 },
  { date: "2026-01-17", code: 3, min: 17, max: 29 },
  { date: "2026-01-18", code: 63, min: 16, max: 27 },
  { date: "2026-01-19", code: 95, min: 15, max: 25 },
];

export type ForecastOptions = {
  currentTemperature?: number;
  currentCode?: number;
  todayMin?: number;
  todayMax?: number;
  days?: Array<{ date: string; code: number | null; min: number | null; max: number | null }>;
};

// Corpo no formato do /v1/forecast, com 5 dias por padrão (o `padrao` da SPEC-24).
export function openMeteoForecast(options: ForecastOptions = {}): OpenMeteoForecast {
  const days = options.days ?? DEFAULT_DAYS;
  return {
    current: {
      temperature_2m: options.currentTemperature ?? 28,
      weather_code: options.currentCode ?? 2,
    },
    daily: {
      time: days.map((day) => day.date),
      weather_code: days.map((day) => day.code),
      temperature_2m_max: days.map((day) =>
        day.date === "2026-01-15" ? (options.todayMax ?? day.max) : day.max,
      ),
      temperature_2m_min: days.map((day) =>
        day.date === "2026-01-15" ? (options.todayMin ?? day.min) : day.min,
      ),
    },
  };
}
