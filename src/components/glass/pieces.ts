// Um pedaço só do pacote para as peças da identidade Glass, com os nomes do registro
// (src/components/cabine-v2/kit.tsx).
import "@/components/glass-ui/kit.css";
import "./glass.css";

export { GlassCompletionAlarm as CompletionAlarm, GlassEventAlarm as EventAlarm } from "./alarms";
export { GlassAttentionIcon as AttentionIcon, GlassTaskCheck as TaskCheck } from "./panels";
export {
  GlassForecastChart as ForecastChart,
  GlassWindyBackdrop as WindyBackdrop,
} from "./panels-media";
export {
  GlassCommandButton as CommandButton,
  GlassDial as Dial,
  GlassLoader as Loader,
  GlassOptions as Options,
  GlassProductivityLayout as ProductivityLayout,
  GlassSessionSteps as SessionSteps,
} from "./productivity";
export { GlassHeaderStatus as HeaderStatus, GlassPage as Page } from "./shell";
export {
  GlassCard as Card,
  GlassSkeleton as Skeleton,
  GlassTag as Tag,
  GlassTodayTime as TodayTime,
  GlassWeatherTile as WeatherTile,
} from "./today";
