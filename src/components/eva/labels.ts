import type { EvaStatusTone } from "@/components/evangelion/status-plate";
import type { SourceState } from "@/lib/runtime/runtime";

// Textos em japonês da identidade Evangelion (SPEC-122), sempre decorativos (`aria-hidden`). A
// fonte src/lib/cabine-v2/fonts/shippori-mincho-b1-800-eva.woff2 só tem os caracteres usados
// aqui: caractere novo exige gerar o arquivo de novo (docs/design.md, "Evangelion").

export const PANEL_KANJI: Partial<Record<string, string>> = {
  today: "今日",
  agenda: "予定",
  tasks: "任務",
  weather: "天気",
  productivity: "集中",
  spotify: "音楽",
  windy: "風",
  attention: "注意",
};

export const SOURCE_PLATES: Record<
  SourceState,
  { tone: EvaStatusTone; label: string; kanji: string }
> = {
  ready: { tone: "ok", label: "NORMAL", kanji: "正常" },
  loading: { tone: "neutral", label: "BUSCANDO", kanji: "取得" },
  stale: { tone: "warn", label: "DESATUALIZADO", kanji: "遅延" },
  paused: { tone: "neutral", label: "PAUSADO", kanji: "停止" },
  error: { tone: "alert", label: "FALHA", kanji: "異常" },
  unauthorized: { tone: "alert", label: "SEM ACESSO", kanji: "認証" },
};

export const COMPLETION_KANJI = "作業終了";
export const EVENT_KANJI = "予定開始";
