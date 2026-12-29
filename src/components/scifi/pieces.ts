// Um pedaço só do pacote para as peças da identidade Sci-Fi, com os nomes do registro
// (src/components/cabine-v2/kit.tsx).
import "./scifi.css";

export { Skeleton } from "@/components/scificn/skeleton";
export { Spinner as Loader } from "@/components/scificn/spinner";
export { ScifiCompletionAlarm as CompletionAlarm } from "./completion-alarm";
export { ScifiEventAlarm as EventAlarm } from "./event-alarm";
export { ScifiForms as Page } from "./forms";
export { ScifiHeaderStatus as HeaderStatus } from "./header-status";
export {
  ScifiForecastChart as ForecastChart,
  ScifiWindyTerminal as WindyBackdrop,
} from "./panels-media";
export { ScifiAttentionStatus as AttentionSummary, ScifiTaskCheck as TaskCheck } from "./panels";
export {
  ScifiCommandButton as CommandButton,
  ScifiDial as Dial,
  ScifiOption as Option,
  ScifiProductivityLayout as ProductivityLayout,
} from "./productivity";
export {
  ScifiCard as Card,
  ScifiTag as Tag,
  ScifiTodayTime as TodayTime,
  ScifiWeatherTile as WeatherTile,
} from "./today";
