import { defaultPanelConfig } from "@/app/panels";
import { requireSession } from "@/lib/auth/session";
import { parsePreferences } from "@/lib/preferences/parse";
import { getUserPreferences } from "@/lib/preferences/store";
import { getForecast } from "@/lib/weather/client";
import { WeatherError, type WeatherErrorCode } from "@/lib/weather/errors";

// Previsão do Open-Meteo para o local salvo em user_preferences (SPEC-24, ADR 0006/0007).
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

const FAILURES: Record<WeatherErrorCode, { status: number; error: string }> = {
  not_configured: { status: 503, error: "weather_not_configured" },
  rate_limited: { status: 429, error: "weather_rate_limited" },
  unavailable: { status: 502, error: "weather_unavailable" },
  invalid_response: { status: 502, error: "weather_invalid_response" },
};

function failure(status: number, error: string) {
  return Response.json({ error }, { status, headers });
}

export async function GET(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return failure(401, "unauthorized");
  }

  try {
    const row = await getUserPreferences(session.user.id);
    const { weatherLocation } = parsePreferences(row, defaultPanelConfig);
    if (!weatherLocation) {
      return failure(503, "weather_not_configured");
    }

    const forecast = await getForecast(weatherLocation, { signal: request.signal });
    return Response.json(forecast, { headers });
  } catch (error) {
    if (error instanceof WeatherError) {
      const { status, error: code } = FAILURES[error.code];
      return failure(status, code);
    }
    return failure(500, "internal");
  }
}
