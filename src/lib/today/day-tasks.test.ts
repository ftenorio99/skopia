import { describe, expect, it } from "vitest";

import { taskDetailParts, todayInSaoPaulo } from "@/lib/tasks/group";
import type { TaskItem } from "@/lib/tasks/types";

import { dayTasks } from "./day-tasks";

function makeTask(id: string, fields: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title: id,
    dueDate: "2026-01-15",
    dueTime: null,
    listName: null,
    repeat: null,
    completedAt: null,
    createdAt: "2026-01-01T12:00:00Z",
    ...fields,
  };
}

describe("dayTasks", () => {
  it("filtra apenas tarefas abertas com dueDate <= hoje em São Paulo, ignorando sem data, futuras e concluídas (CA6)", () => {
    // 23:30 de 15/01 em -03:00 já é 16/01 em UTC.
    const today = todayInSaoPaulo(new Date("2026-01-15T23:30:00-03:00"));
    expect(today).toBe("2026-01-15");

    const tasks = [
      makeTask("atrasada", { dueDate: "2026-01-14" }),
      makeTask("hoje-passada", { dueDate: "2026-01-15", dueTime: "08:00" }),
      makeTask("futura", { dueDate: "2026-01-16" }),
      makeTask("sem-data", { dueDate: null }),
      makeTask("concluida", { dueDate: "2026-01-15", completedAt: "2026-01-15T10:00:00Z" }),
    ];

    const result = dayTasks(tasks, today);
    expect(result.map((t) => t.id)).toEqual(["atrasada", "hoje-passada"]);
    expect(result[0].due).toBe("overdue");
    expect(result[1].due).toBe("today");
    expect(taskDetailParts(result[1], today).mark).toBe("Hoje");
  });

  it("ordena como Próximas (atrasadas na frente por data, depois criação e id) (CA7)", () => {
    const today = "2026-01-15";
    const tasks = [
      makeTask("hoje-b", { dueDate: "2026-01-15", createdAt: "2026-01-02T12:00:00Z" }),
      makeTask("atrasada-recente", { dueDate: "2026-01-14" }),
      makeTask("hoje-a", { dueDate: "2026-01-15", createdAt: "2026-01-01T12:00:00Z" }),
      makeTask("atrasada-antiga", { dueDate: "2026-01-10" }),
    ];

    const result = dayTasks(tasks, today);
    expect(result.map((t) => t.id)).toEqual([
      "atrasada-antiga",
      "atrasada-recente",
      "hoje-a",
      "hoje-b",
    ]);
    expect(taskDetailParts(result[0], today).mark).toBe("Atrasada");
  });
});
