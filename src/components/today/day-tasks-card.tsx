"use client";

import Link from "next/link";

import { GHOST_LINK_CLASS } from "@/app/ghost-link";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { describeTasksFailure } from "@/components/tasks/tasks-panel";
import { taskDetailParts, todayInSaoPaulo } from "@/lib/tasks/group";
import { tasksSource } from "@/lib/tasks/source";
import { dayTasks } from "@/lib/today/day-tasks";

export function DayTasksCard({ now }: { now: Date | null }) {
  const { refresh, ...snapshot } = useSource(tasksSource);
  const { data, error } = snapshot;

  const failure = error ? describeTasksFailure(error) : null;
  const today = now ? todayInSaoPaulo(now) : null;
  const tasks = today && data ? dayTasks(data.tasks, today) : null;
  const first = tasks && tasks.length > 0 ? tasks[0] : null;
  const remaining = tasks && tasks.length > 1 ? tasks.length - 1 : 0;
  const detail = first && today ? taskDetailParts(first, today) : null;

  return (
    <section
      aria-label="Tarefas do dia"
      className="flex min-w-0 flex-col justify-between gap-1 rounded-card border border-border bg-card px-3.5 py-2"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs tracking-[0.08em] text-muted-foreground uppercase">
          Tarefas do dia
        </h3>
        {tasks && tasks.length > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {tasks.length === 1 ? "1 tarefa" : `${tasks.length} tarefas`}
          </span>
        )}
      </div>

      {tasks && tasks.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma tarefa para hoje.</p>
      )}

      {first && detail && (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-foreground" title={first.title}>
              {first.title}
            </p>
            <p className="min-h-4 truncate text-xs text-muted-foreground">
              {detail.mark && <span className="font-semibold text-foreground">{detail.mark}</span>}
              {detail.rest}
            </p>
          </div>
          {remaining > 0 && (
            <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              +{remaining}
            </span>
          )}
        </div>
      )}

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <SourceStatus snapshot={snapshot} />
        {failure && (
          <div className="flex min-w-0 items-center gap-2">
            {failure.message && (
              <p role="alert" className="min-w-0 text-xs text-destructive">
                {failure.message}
              </p>
            )}
            {failure.action === "login" && (
              <Link href="/login" className={`${GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
