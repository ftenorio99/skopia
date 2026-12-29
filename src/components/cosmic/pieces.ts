// Um pedaço só do pacote para as peças da identidade Cosmic, com os nomes do registro
// (src/components/cabine-v2/kit.tsx).
import "@/components/cosmic-ui/kit.css";
import "./cosmic.css";

export { GlitchText as Title } from "@/components/cosmic-ui/glitch-text";
export { CosmicCompletionAlarm as CompletionAlarm, CosmicEventAlarm as EventAlarm } from "./alarms";
export { CosmicDigits as NightDigits, CosmicDigits as Numeral } from "./digits";
export { CosmicAttentionRadar as AttentionSummary, CosmicTaskCheck as TaskCheck } from "./panels";
export {
  CosmicForecastChart as ForecastChart,
  CosmicWindyTerminal as WindyBackdrop,
} from "./panels-media";
export {
  CosmicCommandButton as CommandButton,
  CosmicDial as Dial,
  CosmicOptions as Options,
  CosmicProductivityLayout as ProductivityLayout,
} from "./productivity";
export {
  CosmicHeaderStatus as HeaderStatus,
  CosmicPage as Page,
  CosmicRailFrame as RailFrame,
} from "./shell";
export {
  CosmicCard as Card,
  CosmicLoader as Loader,
  CosmicSkeleton as Skeleton,
  CosmicTag as Tag,
  CosmicTodayTime as TodayTime,
  CosmicWeatherTile as WeatherTile,
} from "./today";
