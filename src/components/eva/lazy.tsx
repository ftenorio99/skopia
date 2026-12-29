"use client";

import type { ComponentType } from "react";

import { lazyPiece } from "@/components/cabine-v2/lazy-piece";

type Pieces = typeof import("./pieces");
type PieceName = Extract<keyof Pieces, `Eva${string}`>;
type PropsOf<Name extends PieceName> = Parameters<Pieces[Name]>[0];

// Peças da identidade Evangelion (SPEC-122, ADR 0009), carregadas só quando ela está ativa: este
// é o único ponto de entrada, para o código do kit e o @ui-sdk ficarem fora do JavaScript das
// outras identidades (CA8).
const piece = <Name extends PieceName>(name: Name) =>
  lazyPiece<PropsOf<Name>>(() =>
    import("./pieces").then((pieces) => pieces[name] as ComponentType<PropsOf<Name>>),
  );

export const EvaHeaderStatus = piece("EvaHeaderStatus");
export const EvaTodayTime = piece("EvaTodayTime");
export const EvaWeatherTile = piece("EvaWeatherTile");
export const EvaEventAlarm = piece("EvaEventAlarm");
export const EvaProductivityLayout = piece("EvaProductivityLayout");
export const EvaDial = piece("EvaDial");
export const EvaCommandButton = piece("EvaCommandButton");
export const EvaOptions = piece("EvaOptions");
export const EvaNumeral = piece("EvaNumeral");
export const EvaTaskConnector = piece("EvaTaskConnector");
export const EvaAttentionMap = piece("EvaAttentionMap");
export const EvaForecastChart = piece("EvaForecastChart");
export const EvaTrackWave = piece("EvaTrackWave");
export const EvaContours = piece("EvaContours");
export const EvaTouch = piece("EvaTouch");
export const EvaCompletionAlarm = piece("EvaCompletionAlarm");

export async function playEvaSfx(kind: "alert" | "confirm"): Promise<boolean> {
  return (await import("./pieces")).playSfx(kind);
}
