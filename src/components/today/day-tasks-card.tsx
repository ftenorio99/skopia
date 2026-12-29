"use client";

import Link from "next/link";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { ScifiBadge, ScifiCard, ScifiSkeleton } from "@/components/scifi/lazy";
import { describeTasksFailure } from "@/components/tasks/tasks-panel";
import {
  TODAY_CARD_CLASS,
  TODAY_CARD_HEADER_CLASS,
  TODAY_CARD_TITLE_CLASS,
  V2_GHOST_LINK_CLASS,
} from "@/lib/cabine-v2/classes";
import { taskDetailParts, todayInSaoPaulo } from "@/lib/tasks/group";
import { tasksSource } from "@/lib/tasks/source";
import { dayTasks } from "@/lib/today/day-tasks";

export function DayTasksCard({ now }: { now: Date | null }) {
  const { refresh, ...snapshot } = useSource(tasksSource);
  const { data, error } = snapshot;
  const eva = useIsEva();
  const scifi = useIsScifi();

  const failure = error ? describeTasksFailure(error) : null;
  const today = now ? todayInSaoPaulo(now) : null;
  const tasks = today && data ? dayTasks(data.tasks, today) : null;
  const first = tasks && tasks.length > 0 ? tasks[0] : null;
  const remaining = tasks && tasks.length > 1 ? tasks.length - 1 : 0;
  const detail = first && today ? taskDetailParts(first, today) : null;

  const count =
    tasks && tasks.length > 0
      ? tasks.length === 1
        ? "1 tarefa"
        : `${tasks.length} tarefas`
      : null;

  const body = (
    <>
      {tasks && tasks.length === 0 && (
        <p className="text-sm text-v2-muted">Nenhuma tarefa para hoje.</p>
      )}

      {first && detail && (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-v2-foreground" title={first.title}>
              {first.title}
            </p>
            <p className="min-h-4 truncate text-xs text-v2-muted">
              {scifi && detail.mark === "Atrasada" && (
                <ScifiBadge variant="CRITICAL" pulse>
                  {detail.mark}
                </ScifiBadge>
              )}
              {detail.mark && !(scifi && detail.mark === "Atrasada") && (
                <span
                  className={
                    eva && detail.mark === "Atrasada"
                      ? "eva-overdue eva-blink"
                      : "font-semibold text-v2-foreground"
                  }
                >
                  {detail.mark}
                </span>
              )}
              {detail.rest}
            </p>
          </div>
          {remaining > 0 && (
            <span className="shrink-0 font-mono text-xs text-v2-muted tabular-nums">
              +{remaining}
            </span>
          )}
        </div>
      )}

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <SourceStatus snapshot={snapshot} palette="v2" />
        {failure && (
          <div className="flex min-w-0 items-center gap-2">
            {failure.message && (
              <p role="alert" className="min-w-0 text-xs text-v2-danger">
                {failure.message}
              </p>
            )}
            {failure.action === "login" && (
              <Link href="/login" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );

  if (scifi) {
    return (
      <ScifiCard
        title="Tarefas do dia"
        extra={count && <ScifiBadge symbol={false}>{count}</ScifiBadge>}
        cursor
      >
        {!data && !error && <ScifiSkeleton className="h-10" />}
        {body}
      </ScifiCard>
    );
  }

  return (
    <section aria-label="Tarefas do dia" className={eva ? "eva-card" : TODAY_CARD_CLASS}>
      <div className={eva ? "eva-card-head" : TODAY_CARD_HEADER_CLASS}>
        <h3 className={eva ? "eva-card-title" : TODAY_CARD_TITLE_CLASS}>Tarefas do dia</h3>
        {count && (
          <span
            className={
              eva
                ? "eu-badge"
                : "text-xs text-v2-muted tabular-nums precision:font-semibold precision:text-v2-accent"
            }
          >
            {count}
          </span>
        )}
      </div>

      {body}
    </section>
  );
}
