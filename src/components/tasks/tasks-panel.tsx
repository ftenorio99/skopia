"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";

import { useIsEva } from "@/components/cabine-v2/identity-context";
import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { EvaNumeral } from "@/components/eva/lazy";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import {
  AGENDA_CONTROL_CLASS,
  TASKS_EMPTY_CLASS,
  TASKS_FILTER_ACTIVE_CLASS,
  TASKS_FILTER_INACTIVE_CLASS,
  TASKS_SIDE_CLASS,
  V2_GHOST_LINK_CLASS,
} from "@/lib/cabine-v2/classes";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";
import { TasksFetchError, TasksUnauthorizedError } from "@/lib/tasks/fetch-tasks";
import {
  groupTasks,
  paginate,
  summarizeTasks,
  todayInSaoPaulo,
  type TasksSummary,
} from "@/lib/tasks/group";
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

const FILTERS: { id: Filter; label: string; empty: string; hint: string }[] = [
  {
    id: "upcoming",
    label: "Próximas",
    empty: "Nenhuma tarefa próxima.",
    hint: "As tarefas com prazo aparecem aqui.",
  },
  {
    id: "undated",
    label: "Sem data",
    empty: "Nenhuma tarefa sem data.",
    hint: "As tarefas sem prazo aparecem aqui.",
  },
  {
    id: "completed",
    label: "Concluídas",
    empty: "Nenhuma tarefa concluída.",
    hint: "As tarefas concluídas aparecem aqui.",
  },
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

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={direction === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

function PageButton({
  label,
  direction,
  disabled,
  onClick,
}: {
  label: string;
  direction: "left" | "right";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={AGENDA_CONTROL_CLASS}
    >
      <Chevron direction={direction} />
    </button>
  );
}

function plural(count: number, singular: string, pluralForm: string) {
  return count === 1 ? singular : pluralForm;
}

// Resumo das pendências (SPEC-70): o total de abertas na fonte display e a divisão por prazo,
// que soma os filtros. A urgência vem da palavra; a cor e o traço só reforçam.
function TasksSummaryBlock({ summary }: { summary: TasksSummary | null }) {
  const eva = useIsEva();
  const word = "text-xs text-v2-muted precision:font-mono precision:uppercase";
  const rows = summary
    ? [
        {
          count: summary.overdue,
          label: plural(summary.overdue, "atrasada", "atrasadas"),
          tone: summary.overdue > 0 ? "danger" : "none",
        },
        { count: summary.today, label: "hoje", tone: summary.today > 0 ? "accent" : "none" },
        {
          count: summary.future,
          label: plural(summary.future, "futura", "futuras"),
          tone: "none",
        },
        { count: summary.undated, label: "sem data", tone: "none" },
      ]
    : [];
  return (
    <div
      role="group"
      aria-label="Resumo das tarefas"
      data-testid="tasks-summary"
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
                data-testid="tasks-pending-count"
                className="font-v2-display text-[clamp(40px,min(7cqw,14cqh),80px)] leading-none text-v2-foreground tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)] precision:text-v2-accent portrait:text-[clamp(40px,12cqw,80px)]"
              >
                {eva ? <EvaNumeral text={`${summary.pending}`} /> : summary.pending}
              </span>{" "}
              <span className={`font-semibold precision:tracking-[0.12em] ${word}`}>
                {plural(summary.pending, "pendente", "pendentes")}
              </span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {rows.map((row) => (
              <p key={row.label} className="flex min-w-0 items-center gap-1.5 leading-4">
                <span
                  aria-hidden="true"
                  className={`h-3 w-[3px] shrink-0 ${row.tone === "danger" ? "bg-v2-danger" : row.tone === "accent" ? "bg-v2-accent" : "bg-v2-border"}`}
                />
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${row.tone === "danger" ? "text-v2-danger" : row.tone === "accent" ? "text-v2-accent" : "text-v2-foreground"}`}
                >
                  {row.count}
                </span>{" "}
                <span className={`truncate ${word}`}>{row.label}</span>
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Ícone decorativo do estado vazio: verificação ("Próximas", "Concluídas") ou calendário
// riscado ("Sem data").
function EmptyIcon({ filter }: { filter: Filter }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-8 text-v2-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {filter === "undated" ? (
        <>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M4 10h16M9 3v4M15 3v4M3 21L21 3" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M8 12.5l2.5 2.5L16 9.5" />
        </>
      )}
    </svg>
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
  const summary = groups ? summarizeTasks(groups) : null;

  function count(filter: Filter) {
    const total = groups![filter].length;
    return filter === "completed" && data!.completedTruncated ? `${total}+` : `${total}`;
  }

  return (
    <div
      className={`relative flex h-full flex-col justify-center overflow-hidden ${PANEL_FRAME_CLASS}`}
    >
      <h2 className="sr-only">Tarefas</h2>
      {/* Paisagem: coluna lateral (resumo, filtros, link) à esquerda e lista com a barra de
          baixo à direita. Retrato: tudo empilhado (SPEC-70, docs/design.md "Painel Tarefas"). */}
      <div
        data-testid="tasks-layout"
        className="mx-auto grid max-h-104 min-h-0 w-full max-w-6xl flex-1 grid-cols-[clamp(13rem,32cqw,17rem)_minmax(0,1fr)] grid-rows-[auto_auto] content-center gap-x-4 gap-y-1.5 [container-type:size] [grid-template-areas:'side_list'_'side_foot'] ambient:gap-x-6 portrait:max-h-160 portrait:grid-cols-1 portrait:grid-rows-[auto_auto_auto] portrait:gap-y-2 portrait:[grid-template-areas:'side'_'list'_'foot']"
      >
        <div
          data-testid="tasks-side"
          className={`${TASKS_SIDE_CLASS} self-center [grid-area:side] portrait:self-start`}
        >
          <TasksSummaryBlock summary={summary} />
          <div
            role="group"
            aria-label="Filtros de tarefas"
            className="flex flex-col gap-0.5 portrait:grid portrait:grid-cols-3 portrait:gap-1"
          >
            {FILTERS.map(({ id, label }) => {
              const pressed = id === view.filter;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => setView({ filter: id, page: 1 })}
                  className={pressed ? TASKS_FILTER_ACTIVE_CLASS : TASKS_FILTER_INACTIVE_CLASS}
                >
                  <span className="truncate">{label}</span>
                  {groups && (
                    <span className={`font-mono tabular-nums ${pressed ? "" : "text-v2-muted"}`}>
                      &nbsp;{count(id)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <CreateTaskLink href={kairoWebUrl} />
        </div>

        <div data-testid="tasks-list" className="min-w-0 self-end [grid-area:list]">
          {groups && page.items.length === 0 ? (
            <div className={TASKS_EMPTY_CLASS}>
              <EmptyIcon filter={view.filter} />
              <p className="text-sm text-v2-foreground">{current.empty}</p>
              <p className="text-xs text-v2-muted">{current.hint}</p>
            </div>
          ) : (
            <TaskList tasks={page.items} today={today} renderActions={actions} />
          )}
        </div>

        {/* Barra de baixo: paginação à esquerda e linha de estado à direita; a mensagem pode
            quebrar, a ação nunca é cortada. */}
        <div
          data-testid="tasks-footer"
          className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 self-start [grid-area:foot]"
        >
          {page.pageCount > 1 && (
            <div className="flex shrink-0 items-center gap-1">
              <PageButton
                label="Página anterior"
                direction="left"
                disabled={page.page === 1}
                onClick={() => setView({ ...view, page: page.page - 1 })}
              />
              <span className="font-mono text-xs whitespace-nowrap text-v2-muted tabular-nums">
                {page.page} de {page.pageCount}
              </span>
              <PageButton
                label="Próxima página"
                direction="right"
                disabled={page.page === page.pageCount}
                onClick={() => setView({ ...view, page: page.page + 1 })}
              />
            </div>
          )}
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-2">
            <SourceStatus snapshot={snapshot} palette="v2" />
            {failure?.message && (
              <p role="alert" className="min-w-0 text-xs text-v2-danger">
                {failure.message}
              </p>
            )}
            {failure?.action === "login" && (
              <Link href="/login" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure?.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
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
