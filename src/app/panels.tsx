import { AgendaPanel } from "@/components/agenda/agenda-panel";
import { AttentionPanel } from "@/components/attention/attention-panel";
import type { Panel } from "@/components/carousel/carousel";
import { ProductivityPanel } from "@/components/productivity/productivity-panel";
import { SpotifyPanel } from "@/components/spotify/spotify-panel";
import { TasksPanelServer } from "@/components/tasks/tasks-panel-server";
import { TodayPanel } from "@/components/today/today-panel";
import { WeatherPanel } from "@/components/weather/weather-panel";
import { WindyMapPanel } from "@/components/windy-map/windy-map-panel";
import type { PanelConfig } from "@/lib/panels/resolve-panels";
import type { ClockConfig } from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { DEFAULT_WINDY_EMBED_URL } from "@/lib/windy/config";

// Registro de painéis da página inicial: id, título e conteúdo de cada um. A ordem, os ocultos
// e o painel inicial vêm da configuração (SPEC-8).
export function buildPanelRegistry(
  clocks: ClockConfig[] = [],
  weatherLocation: WeatherLocation | null = null,
  windyEmbedUrl: string = DEFAULT_WINDY_EMBED_URL,
  attentionRepos: readonly string[] = [],
): Panel[] {
  return [
    {
      id: "today",
      title: "Hoje",
      content: <TodayPanel clocks={clocks} weatherLocation={weatherLocation} />,
    },
    { id: "agenda", title: "Agenda", content: <AgendaPanel /> },
    { id: "tasks", title: "Tarefas", content: <TasksPanelServer /> },
    { id: "weather", title: "Clima", content: <WeatherPanel location={weatherLocation} /> },
    { id: "productivity", title: "Produtividade", content: <ProductivityPanel /> },
    { id: "spotify", title: "Spotify", content: <SpotifyPanel /> },
    {
      id: "windy",
      title: "Mapa Windy",
      content: <WindyMapPanel location={weatherLocation} embedBaseUrl={windyEmbedUrl} />,
    },
    { id: "attention", title: "Atenção", content: <AttentionPanel repos={attentionRepos} /> },
  ];
}

export const panelRegistry: Panel[] = buildPanelRegistry();

// Ids do registro, na ordem: o envio de /settings precisa citar cada um exatamente uma vez.
export const panelIds = panelRegistry.map((panel) => panel.id);

// Configuração padrão: ordem do registro, nenhum painel oculto, abre no "Hoje". Vale quando o
// usuário não salvou painéis em /settings ou quando o valor salvo é inválido (SPEC-10).
export const defaultPanelConfig: PanelConfig = {
  order: panelIds,
  hidden: [],
  initial: "today",
};
