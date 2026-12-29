"use client";

import { lazy, Suspense, type ComponentType } from "react";

type Pieces = typeof import("./pieces");
type PieceName = Extract<keyof Pieces, `Eva${string}`>;
type PropsOf<Name extends PieceName> = Parameters<Pieces[Name]>[0];

// Peças da identidade Evangelion (SPEC-122, ADR 0009), carregadas só quando ela está ativa: este
// é o único ponto de entrada, para o código do kit e o @ui-sdk ficarem fora do JavaScript das
// outras identidades (CA8). É `React.lazy`, e não `next/dynamic`, porque o segundo soma 1,2 KB ao
// pacote de todas as identidades e, com o Turbopack do Next 16.4, pré-carrega um pedaço que o build
// não gera (404). Sem ele, o HTML do servidor chega antes do eva.css: o globals.css esconde o
// carrossel até a folha chegar (`eva-reveal`).
function piece<Name extends PieceName>(name: Name) {
  const Piece = lazy(() =>
    import("./pieces").then((pieces) => ({
      default: pieces[name] as ComponentType<PropsOf<Name>>,
    })),
  ) as unknown as ComponentType<PropsOf<Name>>;
  return function EvaPiece(props: PropsOf<Name>) {
    return (
      <Suspense fallback={null}>
        <Piece {...props} />
      </Suspense>
    );
  };
}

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
