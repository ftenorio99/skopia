// Regras puras do bloco "Tarefas do dia" do painel Hoje (SPEC-13).

import { groupTasks, type UpcomingTask } from "@/lib/tasks/group";
import type { TaskItem } from "@/lib/tasks/types";

/**
 * Tarefas abertas que vencem hoje ou estão atrasadas, na ordem de "Próximas"
 * (`dueDate` crescente, depois criação e `id`).
 */
export function dayTasks(tasks: TaskItem[], today: string): UpcomingTask[] {
  return groupTasks(tasks, today).upcoming.filter((task) => task.due !== "future");
}
