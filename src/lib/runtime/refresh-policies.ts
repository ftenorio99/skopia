// Intervalo e idade de "velho" de cada fonte, da tabela "Frequência de atualização" de
// docs/levantamento/funcionalidades.md.

export type RefreshPolicy = { intervalMs: number; staleAfterMs: number };

const SECOND = 1000;
const MINUTE = 60 * SECOND;

function policy(intervalMs: number, staleAfterMs: number): RefreshPolicy {
  return { intervalMs, staleAfterMs };
}

export const refreshPolicies = {
  spotifyNowPlaying: policy(5 * SECOND, 30 * SECOND),
  homeAssistant: policy(30 * SECOND, 2 * MINUTE),
  spotifyDevices: policy(30 * SECOND, 2 * MINUTE),
  tasks: policy(1 * MINUTE, 3 * MINUTE),
  agenda: policy(5 * MINUTE, 15 * MINUTE),
  finance: policy(5 * MINUTE, 15 * MINUTE),
  jellyfin: policy(5 * MINUTE, 15 * MINUTE),
  weather: policy(15 * MINUTE, 30 * MINUTE),
  // Clima do modo noturno, que é o modo de baixo consumo da SPEC-25.
  nightWeather: policy(30 * MINUTE, 60 * MINUTE),
};
