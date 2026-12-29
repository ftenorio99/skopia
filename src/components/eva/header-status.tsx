"use client";

import {
  PanelSourceState,
  type HeaderStatusProps,
} from "@/components/cabine-v2/panel-source-state";
import { EvaStatusPlate } from "@/components/evangelion/status-plate";
import type { SourceState } from "@/lib/runtime/runtime";

import "./eva.css";
import { PANEL_KANJI, SOURCE_PLATES } from "./labels";

function Plate({ state }: { state: SourceState }) {
  const plate = SOURCE_PLATES[state];
  return (
    <EvaStatusPlate
      // O estado de cada fonte já é anunciado pelo texto do painel ("Erro ao atualizar").
      live={false}
      aria-hidden="true"
      data-testid="eva-source-plate"
      data-state={state}
      tone={plate.tone}
      label={plate.label}
      labelJp={plate.kanji}
      className={plate.tone === "alert" ? "eva-blink" : undefined}
    />
  );
}

// Kanji decorativo do painel e placa do estado das fontes no cabeçalho (SPEC-122).
export function EvaHeaderStatus(props: HeaderStatusProps) {
  const kanji = PANEL_KANJI[props.panelId];
  return (
    <div className="eva-header-status">
      {kanji && (
        <span aria-hidden="true" data-testid="eva-kanji" className="eva-kanji">
          {kanji}
        </span>
      )}
      <PanelSourceState {...props} render={(state) => <Plate state={state} />} />
    </div>
  );
}
