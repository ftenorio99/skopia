"use client";

import { useId } from "react";

import { CheckboxMark } from "@/components/cosmic-ui/checkbox";
import { RadarScan, type RadarTarget } from "@/components/cosmic-ui/radar-scan";
import { HUMAN_ATTENTION_CATEGORIES } from "@/lib/attention/types";
import {
  categoryTone,
  formatCount,
  SUMMARY_LABELS,
  type AttentionSummary,
  type HumanCategory,
} from "@/lib/attention/view";

import "./panels.css";
import { CosmicDigits } from "./digits";

// Checkbox do kit numa tarefa (#141): vazio enquanto ela está aberta, marcado no "Confirmar" e na
// concluída.
export function CosmicTaskCheck({ phase }: { phase: "idle" | "armed" | "pending" | "done" }) {
  return <CheckboxMark checked={phase !== "idle"} data-testid="cosmic-check" />;
}

// Um alvo por categoria com itens, cada uma no próprio setor; as críticas ficam mais perto do centro.
function targetsOf(summary: AttentionSummary | null): RadarTarget[] {
  return HUMAN_ATTENTION_CATEGORIES.flatMap((category, index) => {
    if (!summary?.counts[category as HumanCategory]) return [];
    const critical = categoryTone(category) === "danger";
    return {
      id: category,
      angle: 30 + index * 60,
      distance: critical ? 0.42 : 0.74,
      tone: critical ? "danger" : "default",
    };
  });
}

// Resumo da Central de Atenção com o Radar Scan ao lado (#141): os mesmos textos das outras identidades, e
// o radar só ilustra.
export function CosmicAttentionRadar({ summary }: { summary: AttentionSummary | null }) {
  const gradientId = useId();
  return (
    <div
      role="group"
      aria-label="Precisa de você"
      data-testid="attention-summary"
      className="cosmic-attention"
    >
      {summary && (
        <>
          <p className="cosmic-attention-total">
            <span data-testid="attention-total">
              <CosmicDigits text={formatCount(summary.total)} />
            </span>{" "}
            <span>{summary.total === 1 ? "pede você" : "pedem você"}</span>
          </p>
          <div className="cosmic-attention-rows">
            {HUMAN_ATTENTION_CATEGORIES.map((category) => {
              const count = summary.counts[category as HumanCategory];
              return (
                <p
                  key={category}
                  data-testid={`attention-count-${category}`}
                  data-tone={count > 0 ? categoryTone(category) : "none"}
                >
                  <span>{formatCount(count)}</span>{" "}
                  <span>{SUMMARY_LABELS[category as HumanCategory]}</span>
                </p>
              );
            })}
          </div>
          <RadarScan targets={targetsOf(summary)} gradientId={gradientId} />
        </>
      )}
    </div>
  );
}
