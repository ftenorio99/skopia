import { ATTENTION_FILTERS, formatCount, type AttentionFilter } from "@/lib/attention/view";
import { TASKS_FILTER_ACTIVE_CLASS, TASKS_FILTER_INACTIVE_CLASS } from "@/lib/cabine-v2/classes";

// Filtros de 44 px com rótulo e contagem (SPEC-86); o ativo é preenchido, como em Tarefas.
// No retrato, cada botão ocupa a largura do próprio texto, para "Em andamento" não ser cortado.
export function AttentionFilters({
  current,
  counts,
  onChange,
}: {
  current: AttentionFilter;
  counts: Record<AttentionFilter, number> | null;
  onChange: (filter: AttentionFilter) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Filtros da Central de Atenção"
      className="flex flex-col gap-0.5 portrait:flex-row portrait:gap-1"
    >
      {ATTENTION_FILTERS.map(({ id, label }) => {
        const pressed = id === current;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(id)}
            className={`${pressed ? TASKS_FILTER_ACTIVE_CLASS : TASKS_FILTER_INACTIVE_CLASS} min-w-0 portrait:flex-auto`}
          >
            <span className="truncate">{label}</span>
            {counts && (
              <span className={`font-mono tabular-nums ${pressed ? "" : "text-v2-muted"}`}>
                &nbsp;{formatCount(counts[id])}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
