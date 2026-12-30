// Um pedaço só do pacote para as peças da identidade Caderno, nos dois códigos (`sketch` e `sketch-board`), com os nomes
// do registro (src/components/cabine-v2/kit.tsx).
import "@/components/sketchbook-ui/kit.css";
import "./sketch.css";
import "./forms.css";

export { SketchCompletionAlarm as CompletionAlarm, SketchEventAlarm as EventAlarm } from "./alarms";
export { SketchDigits as NightDigits } from "./digits";
export { SketchAttentionIcon as AttentionIcon, SketchTaskCheck as TaskCheck } from "./panels";
export { SketchWindyBackdrop as WindyBackdrop } from "./panels-media";
export {
  SketchCommandButton as CommandButton,
  SketchDial as Dial,
  SketchLoader as Loader,
  SketchOptions as Options,
  SketchProductivityLayout as ProductivityLayout,
  SketchSessionSteps as SessionSteps,
} from "./productivity";
export {
  SketchHeaderStatus as HeaderStatus,
  SketchPage as Page,
  SketchRailFrame as RailFrame,
} from "./shell";
export {
  SketchCard as Card,
  SketchSkeleton as Skeleton,
  SketchTag as Tag,
  SketchTodayTime as TodayTime,
  SketchWeatherTile as WeatherTile,
} from "./today";
