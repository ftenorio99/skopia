"use client";

import type { ComponentType } from "react";

import { lazyPiece } from "@/components/cabine-v2/lazy-piece";

type Pieces = typeof import("./pieces");
type PropsOf<Name extends keyof Pieces> = Parameters<Pieces[Name]>[0] & object;

// Peças da identidade Sci-Fi (#130, ADR 0009): único ponto de entrada, para o código do scificn/ui e
// o Radix só serem baixados com ela ativa (CA9).
const piece = <Name extends keyof Pieces>(name: Name) =>
  lazyPiece<PropsOf<Name>>(() =>
    import("./pieces").then((pieces) => pieces[name] as unknown as ComponentType<PropsOf<Name>>),
  );

export const ScifiAttentionStatus = piece("ScifiAttentionStatus");
export const ScifiBadge = piece("ScifiBadge");
export const ScifiCard = piece("ScifiCard");
export const ScifiCommandButton = piece("ScifiCommandButton");
export const ScifiCompletionAlarm = piece("ScifiCompletionAlarm");
export const ScifiDial = piece("ScifiDial");
export const ScifiEventAlarm = piece("ScifiEventAlarm");
export const ScifiForecastChart = piece("ScifiForecastChart");
export const ScifiForms = piece("ScifiForms") as ComponentType<object>;
export const ScifiHeaderStatus = piece("ScifiHeaderStatus");
export const ScifiOption = piece("ScifiOption");
export const ScifiProductivityLayout = piece("ScifiProductivityLayout");
export const ScifiSkeleton = piece("ScifiSkeleton");
export const ScifiSpinner = piece("ScifiSpinner") as ComponentType<object>;
export const ScifiTaskCheck = piece("ScifiTaskCheck");
export const ScifiTodayTime = piece("ScifiTodayTime");
export const ScifiWeatherTile = piece("ScifiWeatherTile");
export const ScifiWindyTerminal = piece("ScifiWindyTerminal");
