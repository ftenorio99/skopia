import type { ReactNode } from "react";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { EvaTaskConnector } from "@/components/eva/lazy";
import { ScifiTaskCheck } from "@/components/scifi/lazy";
import { TASKS_ITEM_CLASS, TASKS_TAG_CLASS } from "@/lib/cabine-v2/classes";
import { dueStatus, taskDetailParts } from "@/lib/tasks/group";
import type { TaskItem } from "@/lib/tasks/types";

type TaskListProps = {
  // Só as tarefas da página atual.
  tasks: TaskItem[];
  today: string;
  // Ações de cada item, à direita (a #16 usa para concluir).
  renderActions?: (task: TaskItem) => ReactNode;
};

// Datas ("20/11", "05/01/2027") e horas ("09:00") do detalhe, para irem em Atkinson Mono.
const DATE_OR_TIME = /(\d{2}\/\d{2}(?:\/\d{4})?(?: \d{2}:\d{2})?|\d{2}:\d{2})/;

function DetailRest({ text }: { text: string }) {
  return text.split(DATE_OR_TIME).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="font-mono tabular-nums">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

// Urgência legível (SPEC-70): "Atrasada" e "Hoje" viram etiqueta com contorno na mesma cor.
function TaskDetail({ task, today }: { task: TaskItem; today: string }) {
  const { mark, rest } = taskDetailParts(task, today);
  return (
    <p className="min-h-4 truncate text-xs leading-4 text-v2-muted">
      {mark && (
        <span
          className={`${TASKS_TAG_CLASS} ${mark === "Atrasada" ? "text-v2-danger inset-ring-v2-danger" : "text-v2-accent inset-ring-v2-accent"}`}
        >
          {mark}
        </span>
      )}
      <DetailRest text={rest} />
    </p>
  );
}

// Traço decorativo do `precision`, na cor da urgência.
function urgencyBarClass(task: TaskItem, today: string) {
  if (task.completedAt !== null || task.dueDate === null) return "bg-v2-border";
  const status = dueStatus(task.dueDate, today);
  if (status === "overdue") return "bg-v2-danger";
  return status === "today" ? "bg-v2-accent" : "bg-v2-border";
}

export function TaskList({ tasks, today, renderActions }: TaskListProps) {
  const eva = useIsEva();
  const scifi = useIsScifi();
  return (
    <ul className="flex flex-col gap-1">
      {tasks.map((task) => {
        const completed = task.completedAt !== null;
        return (
          <li key={task.id} className={TASKS_ITEM_CLASS}>
            <span
              aria-hidden="true"
              className={`hidden h-8 w-[3px] shrink-0 precision:block ${urgencyBarClass(task, today)}`}
            />
            <div className="min-w-0 flex-1">
              <p
                className={`truncate text-sm ${completed ? "text-v2-muted line-through" : "text-v2-foreground"}`}
                title={task.title}
              >
                {task.title}
              </p>
              <TaskDetail task={task} today={today} />
            </div>
            {eva && completed && <EvaTaskConnector state="seated" />}
            {scifi && completed && <ScifiTaskCheck checked />}
            <div data-slot="task-actions" className="contents">
              {renderActions?.(task)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
