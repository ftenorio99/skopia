// Regras puras do painel Tarefas (SPEC-15): grupos, ordem, texto do item e paginação.

import type { TaskItem } from "./types";

const TIME_ZONE = "America/Sao_Paulo";

export const PAGE_SIZE = 4;

export type DueStatus = "overdue" | "today" | "future";

export type UpcomingTask = TaskItem & { due: DueStatus };

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Data local `AAAA-MM-DD` em São Paulo, qualquer que seja o fuso do aparelho.
export function todayInSaoPaulo(now: Date): string {
  const parts = Object.fromEntries(
    DATE_FORMAT.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// A fronteira é só a data: a hora não muda a situação da tarefa.
export function dueStatus(dueDate: string, today: string): DueStatus {
  if (dueDate < today) return "overdue";
  return dueDate === today ? "today" : "future";
}

function compareText(a: string, b: string) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

// Instantes comparados pelo valor, e não pelo texto, que pode variar na precisão.
function compareInstant(a: string, b: string) {
  return Date.parse(a) - Date.parse(b);
}

function byCreation(a: TaskItem, b: TaskItem) {
  return compareInstant(a.createdAt, b.createdAt) || compareText(a.id, b.id);
}

type Completable = { id: string; completedAt: string | null };

// Da conclusão mais recente para a mais antiga. Também usada pelo route handler no limite.
export function byCompletion(a: Completable, b: Completable) {
  return compareInstant(b.completedAt!, a.completedAt!) || compareText(a.id, b.id);
}

export function groupTasks(
  tasks: TaskItem[],
  today: string,
): { upcoming: UpcomingTask[]; undated: TaskItem[]; completed: TaskItem[] } {
  const open = tasks.filter((task) => task.completedAt === null);
  return {
    upcoming: open
      .flatMap((task) =>
        task.dueDate === null ? [] : [{ ...task, due: dueStatus(task.dueDate, today) }],
      )
      .sort((a, b) => compareText(a.dueDate!, b.dueDate!) || byCreation(a, b)),
    undated: open.filter((task) => task.dueDate === null).sort(byCreation),
    completed: tasks.filter((task) => task.completedAt !== null).sort(byCompletion),
  };
}

// `AAAA-MM-DD` vira `DD/MM`, com o ano quando é diferente do de hoje.
function shortDate(date: string, today: string) {
  const [year, month, day] = date.split("-");
  return today.startsWith(`${year}-`) ? `${day}/${month}` : `${day}/${month}/${year}`;
}

export type TaskDetailParts = {
  // Palavra destacada no começo do detalhe.
  mark: "Atrasada" | "Hoje" | null;
  // O resto do texto, já com os separadores.
  rest: string;
};

export function taskDetailParts(task: TaskItem, today: string): TaskDetailParts {
  let mark: TaskDetailParts["mark"] = null;
  const parts: string[] = [];

  if (task.completedAt !== null) {
    const date = todayInSaoPaulo(new Date(task.completedAt));
    parts.push(`Concluída ${shortDate(date, today)}`);
  } else if (task.dueDate !== null) {
    const status = dueStatus(task.dueDate, today);
    if (status === "today") {
      mark = "Hoje";
      if (task.dueTime) parts.push(task.dueTime);
    } else {
      if (status === "overdue") mark = "Atrasada";
      const date = shortDate(task.dueDate, today);
      parts.push(task.dueTime ? `${date} ${task.dueTime}` : date);
    }
  }
  if (task.listName) parts.push(task.listName);

  const text = parts.join(" · ");
  return { mark, rest: mark && text ? ` · ${text}` : text };
}

export function taskDetail(task: TaskItem, today: string): string {
  const { mark, rest } = taskDetailParts(task, today);
  return `${mark ?? ""}${rest}`;
}

// Página a partir de 1; um número fora do intervalo vai para a página existente mais próxima.
export function paginate<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    items: items.slice((current - 1) * size, current * size),
    page: current,
    pageCount,
  };
}

export type TasksSummary = {
  // Tarefas abertas: Próximas + Sem data.
  pending: number;
  overdue: number;
  today: number;
  future: number;
  undated: number;
};

// Resumo das pendências do painel Tarefas no Cabine v2 (SPEC-70): a divisão por prazo soma
// exatamente os filtros "Próximas" e "Sem data".
export function summarizeTasks(groups: ReturnType<typeof groupTasks>): TasksSummary {
  const count = (status: DueStatus) => groups.upcoming.filter((task) => task.due === status).length;
  return {
    pending: groups.upcoming.length + groups.undated.length,
    overdue: count("overdue"),
    today: count("today"),
    future: count("future"),
    undated: groups.undated.length,
  };
}
