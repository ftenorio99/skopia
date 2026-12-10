// Intervalo e idade de "velho" de cada fonte, da tabela "Frequência de atualização" de
// docs/levantamento/funcionalidades.md.

export type RefreshPolicy = { intervalMs: number; staleAfterMs: number };

const SECOND = 1000;
const MINUTE = 60 * SECOND;

function policy(intervalMs: number, staleAfterMs: number): RefreshPolicy {
  return { intervalMs, staleAfterMs };
}

export const refreshPolicies = {
  // Pomodoro e timer (SPEC-37): a contagem roda no aparelho a partir do `endsAt`; a busca só
  // traz o que outro aparelho mudou.
  productivity: policy(10 * SECOND, 30 * SECOND),
  spotifyNowPlaying: policy(5 * SECOND, 30 * SECOND),
  homeAssistant: policy(30 * SECOND, 2 * MINUTE),
  spotifyDevices: policy(30 * SECOND, 2 * MINUTE),
  tasks: policy(1 * MINUTE, 3 * MINUTE),
  // Central de Atenção (SPEC-85): a atenção humana muda devagar; o velho em 10 min avisa se o
  // GitHub sumir.
  attention: policy(2 * MINUTE, 10 * MINUTE),
  agenda: policy(5 * MINUTE, 15 * MINUTE),
  finance: policy(5 * MINUTE, 15 * MINUTE),
  jellyfin: policy(5 * MINUTE, 15 * MINUTE),
  weather: policy(15 * MINUTE, 30 * MINUTE),
  // Clima do modo noturno, que é o modo de baixo consumo da SPEC-25.
  nightWeather: policy(30 * MINUTE, 60 * MINUTE),
};
