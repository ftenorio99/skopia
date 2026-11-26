import type { ReactNode } from "react";

import { taskDetailParts } from "@/lib/tasks/group";
import type { TaskItem } from "@/lib/tasks/types";

type TaskListProps = {
  // Só as tarefas da página atual.
  tasks: TaskItem[];
  today: string;
  // Ações de cada item, à direita (a #16 usa para concluir).
  renderActions?: (task: TaskItem) => ReactNode;
};

function TaskDetail({ task, today }: { task: TaskItem; today: string }) {
  const { mark, rest } = taskDetailParts(task, today);
  return (
    <p className="min-h-4 truncate text-xs text-muted-foreground">
      {mark && <span className="font-semibold text-foreground">{mark}</span>}
      {rest}
    </p>
  );
}

export function TaskList({ tasks, today, renderActions }: TaskListProps) {
  return (
    <ul className="divide-y divide-border">
      {tasks.map((task) => (
        <li key={task.id} className="flex min-h-12 items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm" title={task.title}>
              {task.title}
            </p>
            <TaskDetail task={task} today={today} />
          </div>
          <div data-slot="task-actions" className="flex shrink-0 items-center">
            {renderActions?.(task)}
          </div>
        </li>
      ))}
    </ul>
  );
}
