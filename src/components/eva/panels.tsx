"use client";

import { EvaConnector, type ConnectorState } from "@/components/evangelion/connector";
import { EvaSevenSeg } from "@/components/evangelion/seven-seg";
import { HUMAN_ATTENTION_CATEGORIES } from "@/lib/attention/types";
import {
  categoryTone,
  formatCount,
  SUMMARY_LABELS,
  type AttentionSummary,
  type HumanCategory,
} from "@/lib/attention/view";

import "./panels.css";

// Número de destaque em 7 segmentos, na altura da letra do elemento em volta. O "+" de "99+" e o "°" não
// existem no mostrador e são desenhados pelo CSS, para o texto não se repetir.
export function EvaNumeral({ text }: { text: string }) {
  const digits = text.replace(/[^\d-]/g, "");
  return (
    <span className="eva-numeral" data-suffix={text.slice(digits.length) || undefined}>
      <span className="sr-only">{text}</span>
      <EvaSevenSeg text={digits} className="eva-seg" />
    </span>
  );
}

const CONNECTOR_STATE = {
  idle: "severed",
  armed: "contact",
  pending: "seated",
  done: "seated",
} as const satisfies Record<string, ConnectorState>;

// Conector de uma tarefa (#124): solto enquanto ela está aberta, encostando no "Confirmar" e
// encaixado ao concluir.
export function EvaTaskConnector({ phase }: { phase: keyof typeof CONNECTOR_STATE }) {
  return <EvaConnector state={CONNECTOR_STATE[phase]} className="eva-connector" />;
}

// Resumo da Central de Atenção como um mapa do sistema (#124): a placa central tem o total e cada
// categoria é uma chapa ligada a ela. Com item crítico, a chapa fica vermelha e o elo se rompe.
export function EvaAttentionMap({ summary }: { summary: AttentionSummary | null }) {
  return (
    <div
      role="group"
      aria-label="Precisa de você"
      data-testid="attention-summary"
      className="eva-map"
    >
      {summary && (
        <>
          <p className="eva-map-core" data-alert={summary.total > 0 ? "" : undefined}>
            <span data-testid="attention-total" className="eva-map-total">
              <EvaNumeral text={formatCount(summary.total)} />
            </span>{" "}
            <span>{summary.total === 1 ? "pede você" : "pedem você"}</span>
          </p>
          <div className="eva-map-nodes">
            {HUMAN_ATTENTION_CATEGORIES.map((category) => {
              const count = summary.counts[category as HumanCategory];
              return (
                <p
                  key={category}
                  data-testid={`attention-count-${category}`}
                  data-tone={count > 0 ? categoryTone(category) : "idle"}
                  className="eva-map-node"
                >
                  <span className="eva-map-count">{formatCount(count)}</span>{" "}
                  <span className="eva-map-label">{SUMMARY_LABELS[category as HumanCategory]}</span>
                </p>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
