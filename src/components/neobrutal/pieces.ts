// Um pedaço só do pacote para as peças da identidade Neobrutal, com os nomes do registro
// (src/components/cabine-v2/kit.tsx).
import "@/components/neobrutalism/kit.css";
import "./neobrutal.css";
import "./forms.css";

export {
  NeobrutalCompletionAlarm as CompletionAlarm,
  NeobrutalEventAlarm as EventAlarm,
} from "./alarms";
export { NeobrutalDigits as NightDigits } from "./digits";
export { NeobrutalAttentionIcon as AttentionIcon, NeobrutalTaskCheck as TaskCheck } from "./panels";
export {
  NeobrutalForecastChart as ForecastChart,
  NeobrutalWindyBackdrop as WindyBackdrop,
} from "./panels-media";
export {
  NeobrutalCommandButton as CommandButton,
  NeobrutalDial as Dial,
  NeobrutalLoader as Loader,
  NeobrutalOptions as Options,
  NeobrutalProductivityLayout as ProductivityLayout,
  NeobrutalSessionSteps as SessionSteps,
} from "./productivity";
export { NeobrutalHeaderStatus as HeaderStatus, NeobrutalPage as Page } from "./shell";
export {
  NeobrutalCard as Card,
  NeobrutalSkeleton as Skeleton,
  NeobrutalTag as Tag,
  NeobrutalTodayTime as TodayTime,
  NeobrutalWeatherTile as WeatherTile,
} from "./today";
