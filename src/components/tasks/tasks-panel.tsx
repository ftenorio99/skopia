"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";

import { GHOST_LINK_CLASS } from "@/app/ghost-link";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";
import { TasksFetchError, TasksUnauthorizedError } from "@/lib/tasks/fetch-tasks";
import { groupTasks, paginate, todayInSaoPaulo } from "@/lib/tasks/group";
import { tasksSource } from "@/lib/tasks/source";
import type { TaskItem } from "@/lib/tasks/types";

import { CompleteTaskButton } from "./complete-task-button";
import { CreateTaskLink } from "./create-task-link";
import { TaskList } from "./task-list";

// Só a tarefa aberta e real ganha o botão: concluída, ou ocorrência futura `virtual`, não (SPEC-16).
export function isCompletable(task: TaskItem): boolean {
  return !task.completedAt && !task.virtual;
}

type Filter = "upcoming" | "undated" | "completed";

const FILTERS: { id: Filter; label: string; empty: string }[] = [
  { id: "upcoming", label: "Próximas", empty: "Nenhuma tarefa próxima." },
  { id: "undated", label: "Sem data", empty: "Nenhuma tarefa sem data." },
  { id: "completed", label: "Concluídas", empty: "Nenhuma tarefa concluída." },
];

// Mensagem e ação de cada falha (tabela da barra de baixo, SPEC-15).
export type TasksFailure = { message: string | null; action: "login" | "retry" | null };

const FETCH_FAILURES: Record<string, TasksFailure> = {
  not_configured: { message: "Kairo não configurado.", action: "retry" },
  // Sem botão: o runtime tenta de novo no próximo intervalo.
  rate_limited: { message: "Limite do kairo atingido.", action: null },
  unavailable: { message: "O kairo não respondeu.", action: "retry" },
  invalid_response: { message: "Resposta inesperada do kairo.", action: "retry" },
};

export function describeTasksFailure(error: Error): TasksFailure {
  if (error instanceof UnauthorizedError) {
    return error instanceof TasksUnauthorizedError && error.origin === "integration"
      ? { message: "Token do kairo recusado.", action: "retry" }
      : { message: "Sessão encerrada.", action: "login" };
  }
  const known = error instanceof TasksFetchError ? FETCH_FAILURES[error.code] : undefined;
  return known ?? { message: null, action: "retry" };
}

const FILTER_BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-base px-4 text-sm focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring";

const PAGE_BUTTON =
  "flex size-11 items-center justify-center rounded-base text-2xl text-muted-foreground hover:text-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-muted-foreground";

function PageButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={PAGE_BUTTON}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

// Painel Tarefas (SPEC-15): uma tela sem rolagem. Concluir pela API e o link para criar tarefa
// são da SPEC-16. O recuo deixa livres as setas, os pontos do carrossel e o link "Configurações".
// `kairoWebUrl` vem do servidor, nunca o token.
export function TasksPanel({
  renderActions,
  kairoWebUrl = null,
}: {
  renderActions?: (task: TaskItem) => ReactNode;
  kairoWebUrl?: string | null;
}) {
  const { refresh, ...snapshot } = useSource(tasksSource);
  const actions =
    renderActions ??
    ((task: TaskItem) =>
      isCompletable(task) ? (
        <CompleteTaskButton task={task} onCompleted={() => refresh()} />
      ) : null);
  const { data, error } = snapshot;
  const [view, setView] = useState<{ filter: Filter; page: number }>({
    filter: "upcoming",
    page: 1,
  });

  // Recalculado a cada render, que acontece pelo menos a cada busca.
  const today = todayInSaoPaulo(new Date());
  const groups = data ? groupTasks(data.tasks, today) : null;
  const current = FILTERS.find((filter) => filter.id === view.filter)!;
  const page = paginate(groups?.[view.filter] ?? [], view.page);

  // A lista encolheu: guarda a última página que existe (ajuste de estado durante o render).
  if (groups && page.page !== view.page) setView({ ...view, page: page.page });

  const failure = error ? describeTasksFailure(error) : null;

  function count(filter: Filter) {
    const total = groups![filter].length;
    return filter === "completed" && data!.completedTruncated ? `${total}+` : `${total}`;
  }

  return (
    <div className="relative flex h-full flex-col justify-center overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]">
      <h2 className="sr-only">Tarefas</h2>
      <div className="mx-auto flex h-full max-h-120 w-full max-w-2xl flex-col gap-2">
        <div role="group" aria-label="Filtros de tarefas" className="flex flex-wrap gap-1">
          {FILTERS.map(({ id, label }) => {
            const pressed = id === view.filter;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={pressed}
                onClick={() => setView({ filter: id, page: 1 })}
                className={`${FILTER_BUTTON} ${pressed ? "bg-muted text-accent" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}
                {groups && <span className="font-mono tabular-nums">&nbsp;{count(id)}</span>}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1">
          {groups && page.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">{current.empty}</p>
          ) : (
            <TaskList tasks={page.items} today={today} renderActions={actions} />
          )}
        </div>

        {/* Em retrato a barra não cabe numa linha: quebra para a mensagem e a ação aparecerem. */}
        <div
          data-testid="tasks-footer"
          className="flex min-h-11 items-center gap-2 portrait:flex-wrap"
        >
          {page.pageCount > 1 && (
            <div className="flex shrink-0 items-center">
              <PageButton
                label="Página anterior"
                disabled={page.page === 1}
                onClick={() => setView({ ...view, page: page.page - 1 })}
              >
                ‹
              </PageButton>
              <span className="font-mono text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                {page.page} de {page.pageCount}
              </span>
              <PageButton
                label="Próxima página"
                disabled={page.page === page.pageCount}
                onClick={() => setView({ ...view, page: page.page + 1 })}
              >
                ›
              </PageButton>
            </div>
          )}
          <div className="ml-auto flex min-w-0 items-center gap-2 portrait:flex-wrap portrait:justify-end">
            <CreateTaskLink href={kairoWebUrl} />
            <SourceStatus snapshot={snapshot} />
            {failure?.message && (
              <p role="alert" className="min-w-0 text-sm text-destructive">
                {failure.message}
              </p>
            )}
            {failure?.action === "login" && (
              <Link href="/login" className={`${GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure?.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
