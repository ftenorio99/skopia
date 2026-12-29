import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { EvaAttentionMap } from "@/components/eva/lazy";
import { ScifiAttentionStatus } from "@/components/scifi/lazy";
import { HUMAN_ATTENTION_CATEGORIES } from "@/lib/attention/types";
import {
  SUMMARY_LABELS,
  categoryTone,
  formatCount,
  type AttentionSummary,
  type HumanCategory,
} from "@/lib/attention/view";
import { ATTENTION_TONE_CLASS } from "@/lib/cabine-v2/classes";

// Resumo "Precisa de você" (SPEC-86): o total das seis categorias na fonte display e a
// contagem de cada uma, uma por linha, para o rótulo nunca ser cortado (em duas colunas, a
// caixa alta do `precision` não cabe em 667 × 375). A cor vem da categoria e só reforça o
// rótulo escrito; zero fica neutro.
// Sem retrato (carregando, sem repositórios, token ausente), o resumo não mostra números.
export function AttentionSummaryBlock({ summary }: { summary: AttentionSummary | null }) {
  const eva = useIsEva();
  const scifi = useIsScifi();
  if (scifi) return <ScifiAttentionStatus summary={summary} />;
  if (eva) return <EvaAttentionMap summary={summary} />;
  const word = "text-xs text-v2-muted precision:font-mono precision:uppercase";
  return (
    <div
      role="group"
      aria-label="Precisa de você"
      data-testid="attention-summary"
      className="flex min-h-[5.5rem] flex-col justify-center gap-1.5 cockpit:pt-2 precision:border-b precision:border-v2-border precision:pb-1.5"
    >
      {summary && (
        <>
          <div className="relative precision:pl-3">
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-0 hidden w-[3px] bg-v2-accent precision:block"
            />
            <span
              aria-hidden="true"
              className="absolute -top-1.5 left-0 hidden h-0.5 w-8 bg-v2-accent cockpit:block"
            />
            <p className="flex items-baseline gap-2">
              <span
                data-testid="attention-total"
                className="font-v2-display text-[clamp(32px,min(7cqw,11cqh),80px)] leading-none text-v2-foreground tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)] precision:text-v2-accent portrait:text-[clamp(40px,12cqw,80px)]"
              >
                {formatCount(summary.total)}
              </span>{" "}
              <span className={`font-semibold precision:tracking-[0.12em] ${word}`}>
                {summary.total === 1 ? "pede você" : "pedem você"}
              </span>
            </p>
          </div>
          <div className="flex flex-col">
            {HUMAN_ATTENTION_CATEGORIES.map((category) => {
              const count = summary.counts[category as HumanCategory];
              const tone = ATTENTION_TONE_CLASS[categoryTone(category)];
              return (
                <p
                  key={category}
                  data-testid={`attention-count-${category}`}
                  className="flex min-w-0 items-center gap-1.5 leading-4"
                >
                  <span
                    aria-hidden="true"
                    className={`h-3 w-[3px] shrink-0 ${count > 0 ? tone.bar : "bg-v2-muted"}`}
                  />
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${count > 0 ? tone.count : "text-v2-muted"}`}
                  >
                    {formatCount(count)}
                  </span>{" "}
                  <span className={`truncate ${word}`}>
                    {SUMMARY_LABELS[category as HumanCategory]}
                  </span>
                </p>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
