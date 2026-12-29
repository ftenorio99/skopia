// Um pedaço só do pacote para as peças da identidade Evangelion, com os nomes do registro
// (src/components/cabine-v2/kit.tsx).
export { EvaCard as Card, EvaTag as Tag } from "./card";
export { EvaCompletionAlarm as CompletionAlarm } from "./completion-alarm";
export { EvaEventAlarm as EventAlarm } from "./event-alarm";
export { EvaHeaderStatus as HeaderStatus } from "./header-status";
export {
  EvaAttentionMap as AttentionSummary,
  EvaNumeral as Numeral,
  EvaTaskConnector as TaskCheck,
} from "./panels";
export {
  EvaContours as WindyBackdrop,
  EvaForecastChart as ForecastChart,
  EvaTrackWave as TrackWave,
} from "./panels-media";
export {
  EvaCommandButton as CommandButton,
  EvaDial as Dial,
  EvaOptions as Options,
  EvaProductivityLayout as ProductivityLayout,
} from "./productivity";
export { EvaTodayTime as TodayTime, EvaWeatherTile as WeatherTile } from "./today-time";
export { EvaTouch as Page } from "./touch";
export { playSfx } from "@/components/evangelion/sfx";
