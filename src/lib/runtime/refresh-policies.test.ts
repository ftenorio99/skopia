import { expect, it } from "vitest";

import { refreshPolicies } from "./refresh-policies";

it("exporta as políticas da tabela do levantamento, em ms", () => {
  expect(refreshPolicies).toEqual({
    productivity: { intervalMs: 10_000, staleAfterMs: 30_000 },
    spotifyNowPlaying: { intervalMs: 5_000, staleAfterMs: 30_000 },
    homeAssistant: { intervalMs: 30_000, staleAfterMs: 120_000 },
    spotifyDevices: { intervalMs: 30_000, staleAfterMs: 120_000 },
    tasks: { intervalMs: 60_000, staleAfterMs: 180_000 },
    attention: { intervalMs: 120_000, staleAfterMs: 600_000 },
    agenda: { intervalMs: 300_000, staleAfterMs: 900_000 },
    finance: { intervalMs: 300_000, staleAfterMs: 900_000 },
    jellyfin: { intervalMs: 300_000, staleAfterMs: 900_000 },
    weather: { intervalMs: 900_000, staleAfterMs: 1_800_000 },
    nightWeather: { intervalMs: 1_800_000, staleAfterMs: 3_600_000 },
  });
});
