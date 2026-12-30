"use client";

import { Spinner } from "@/components/sketchbook-ui/spinner";
import { FoldedMapIcon } from "@/components/windy-map/windy-icons";

import "./panels-media.css";

// Ampulheta do kit no lugar do mapa que ainda não chegou (#168), trocada por um mapa parado quando ele demora. Sai de
// cena quando ele carrega; o estado é anunciado pela barra de baixo, como nas outras identidades.
export function SketchWindyBackdrop({ status }: { status: "loading" | "timeout" | null }) {
  return (
    <div
      aria-hidden="true"
      data-testid="sketch-windy"
      data-status={status ?? "idle"}
      className="sketch-windy"
    >
      {status === "loading" ? <Spinner /> : <FoldedMapIcon />}
    </div>
  );
}
