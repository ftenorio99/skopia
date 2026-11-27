import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Open-Meteo falso do e2e (SPEC-24): responde /v1/forecast, registra as chamadas e permite
// trocar o status e a previsão por latitude. Rodado pelo Playwright com
// `node e2e/fake-open-meteo.ts`, que passa a porta pelo ambiente. Sem dependências.

const port = Number(process.env.FAKE_OPEN_METEO_PORT);
if (!port) throw new Error("Defina FAKE_OPEN_METEO_PORT");

type Forecast = {
  current: { temperature_2m: number; weather_code: number };
  daily: {
    time: string[];
    weather_code: (number | null)[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
  };
};

type State = {
  status: number | null;
  forecasts: Record<string, Forecast>;
};

type Call = {
  method: string;
  path: string;
  query: string;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
};

const DEFAULT_FORECAST: Forecast = {
  current: { temperature_2m: 28, weather_code: 2 },
  daily: {
    time: ["2026-01-15", "2026-01-16", "2026-01-17", "2026-01-18", "2026-01-19"],
    weather_code: [2, 0, 3, 63, 95],
    temperature_2m_max: [30, 31, 29, 27, 25],
    temperature_2m_min: [18, 19, 17, 16, 15],
  },
};

const emptyState = (): State => ({ status: null, forecasts: {} });

let state = emptyState();
let calls: Call[] = [];

function send(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  response.writeHead(status, { "Content-Type": "application/json", ...headers });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage) {
  let text = "";
  request.setEncoding("utf8");
  for await (const chunk of request) text += chunk;
  return text;
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const method = request.method ?? "GET";
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;

  if (path === "/__control/state" && method === "POST") {
    const body = JSON.parse(await readBody(request)) as Partial<State>;
    state = { ...emptyState(), ...body };
    return send(response, 200, {});
  }
  if (path === "/__control/calls") return send(response, 200, calls);
  if (path === "/__control/reset" && method === "POST") {
    state = emptyState();
    calls = [];
    return send(response, 200, {});
  }

  calls.push({
    method,
    path,
    query: url.search,
    latitude: url.searchParams.get("latitude"),
    longitude: url.searchParams.get("longitude"),
    timezone: url.searchParams.get("timezone"),
  });

  if (path !== "/v1/forecast") return send(response, 404, { error: "not_found" });
  if (state.status) return send(response, state.status, { error: "falha de teste" });

  const latitude = url.searchParams.get("latitude") ?? "";
  return send(response, 200, state.forecasts[latitude] ?? DEFAULT_FORECAST);
}

createServer((request, response) => {
  handle(request, response).catch(() => send(response, 400, { error: "bad_request" }));
}).listen(port, "127.0.0.1");
