"use client";

import { CheckboxMark } from "@/components/scificn/checkbox";
import {
  StatusGrid,
  StatusGridHeader,
  StatusGridRow,
  type SystemStatus,
} from "@/components/scificn/status-grid";
import { HUMAN_ATTENTION_CATEGORIES } from "@/lib/attention/types";
import {
  categoryTone,
  formatCount,
  SUMMARY_LABELS,
  type AttentionSummary,
  type AttentionTone,
  type HumanCategory,
} from "@/lib/attention/view";

import "./panels.css";

// Checkbox do kit numa tarefa (#132): vazio enquanto ela está aberta, marcado no "Confirmar" e na
// concluída.
export function ScifiTaskCheck({ phase }: { phase: "idle" | "armed" | "pending" | "done" }) {
  return <CheckboxMark checked={phase !== "idle"} data-testid="scifi-check" />;
}

const STATUS_OF: Record<AttentionTone, SystemStatus> = {
  danger: "CRITICAL",
  accent: "ACTIVE",
  neutral: "OFFLINE",
};

// Resumo da Central de Atenção no Status Grid (#132): o total no cabeçalho e uma linha por categoria,
// com os mesmos textos das outras identidades.
export function ScifiAttentionStatus({ summary }: { summary: AttentionSummary | null }) {
  return (
    <StatusGrid
      role="group"
      aria-label="Precisa de você"
      data-testid="attention-summary"
      className="min-h-[5.5rem]"
    >
      {summary && (
        <>
          <StatusGridHeader>
            <span data-testid="attention-total" className="scifi-numeral">
              {formatCount(summary.total)}
            </span>{" "}
            <span>{summary.total === 1 ? "pede você" : "pedem você"}</span>
          </StatusGridHeader>
          {HUMAN_ATTENTION_CATEGORIES.map((category) => {
            const count = summary.counts[category as HumanCategory];
            return (
              <StatusGridRow
                key={category}
                data-testid={`attention-count-${category}`}
                status={count > 0 ? STATUS_OF[categoryTone(category)] : "OFFLINE"}
                value={formatCount(count)}
              >
                {SUMMARY_LABELS[category as HumanCategory]}
              </StatusGridRow>
            );
          })}
        </>
      )}
    </StatusGrid>
  );
}
