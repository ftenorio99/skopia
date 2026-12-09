import { describe, expect, it } from "vitest";

import { groupTasks, paginate, summarizeTasks, taskDetail, todayInSaoPaulo } from "./group";
import type { TaskItem } from "./types";

const TODAY = "2026-11-26";

function task(id: string, fields: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title: id,
    dueDate: null,
    dueTime: null,
    listName: null,
    repeat: null,
    completedAt: null,
    createdAt: "2026-11-01T12:00:00Z",
    ...fields,
  };
}

const ids = (tasks: TaskItem[]) => tasks.map((item) => item.id);

describe("todayInSaoPaulo", () => {
  it.each([
    ["2026-11-26T02:59:59Z", "2026-11-25"],
    ["2026-11-26T03:00:00Z", "2026-11-26"],
  ])("em %s é %s (CA7)", (now, expected) => {
    expect(todayInSaoPaulo(new Date(now))).toBe(expected);
  });
});

describe("groupTasks", () => {
  it("separa os três grupos e marca atrasada, hoje e futura (CA7)", () => {
    const groups = groupTasks(
      [
        task("overdue", { dueDate: "2026-11-25" }),
        task("today", { dueDate: "2026-11-26", dueTime: "00:01" }),
        task("future", { dueDate: "2026-11-27" }),
        task("undated"),
        task("done-dated", { dueDate: "2026-11-20", completedAt: "2026-11-21T12:00:00Z" }),
        task("done-undated", { completedAt: "2026-11-20T12:00:00Z" }),
      ],
      TODAY,
    );

    expect(groups.upcoming.map((item) => [item.id, item.due])).toEqual([
      ["overdue", "overdue"],
      ["today", "today"],
      ["future", "future"],
    ]);
    expect(ids(groups.undated)).toEqual(["undated"]);
    expect(ids(groups.completed)).toEqual(["done-dated", "done-undated"]);
  });

  it("ordena próximas por data, criação e id, sem olhar a hora (CA8)", () => {
    const { upcoming } = groupTasks(
      [
        task("later", { dueDate: "2026-11-28", createdAt: "2026-11-01T00:00:00Z" }),
        task("evening", {
          dueDate: "2026-11-27",
          dueTime: "18:00",
          createdAt: "2026-11-02T00:00:00Z",
        }),
        task("morning", {
          dueDate: "2026-11-27",
          dueTime: "08:00",
          createdAt: "2026-11-03T00:00:00Z",
        }),
        task("b", { dueDate: "2026-11-27", createdAt: "2026-11-04T00:00:00Z" }),
        task("a", { dueDate: "2026-11-27", createdAt: "2026-11-04T00:00:00Z" }),
      ],
      TODAY,
    );

    expect(ids(upcoming)).toEqual(["evening", "morning", "a", "b", "later"]);
  });

  it("ordena sem data pela criação e id (CA8)", () => {
    const { undated } = groupTasks(
      [
        task("c", { createdAt: "2026-11-03T00:00:00Z" }),
        task("b", { createdAt: "2026-11-02T00:00:00Z" }),
        task("a", { createdAt: "2026-11-02T00:00:00Z" }),
      ],
      TODAY,
    );

    expect(ids(undated)).toEqual(["a", "b", "c"]);
  });

  it("ordena concluídas da conclusão mais recente, com id no empate (CA8)", () => {
    const { completed } = groupTasks(
      [
        task("old", { completedAt: "2026-11-01T00:00:00Z" }),
        task("b", { completedAt: "2026-11-02T00:00:00Z" }),
        task("new", { completedAt: "2026-11-02T00:00:00.500Z" }),
        task("a", { completedAt: "2026-11-02T00:00:00Z" }),
      ],
      TODAY,
    );

    expect(ids(completed)).toEqual(["new", "a", "b", "old"]);
  });
});

describe("taskDetail (CA9)", () => {
  it.each<[Partial<TaskItem>, string]>([
    [{ dueDate: "2026-11-20" }, "Atrasada · 20/11"],
    [{ dueDate: "2026-11-20", dueTime: "09:00" }, "Atrasada · 20/11 09:00"],
    [{ dueDate: "2026-11-26" }, "Hoje"],
    [{ dueDate: "2026-11-26", dueTime: "14:30" }, "Hoje · 14:30"],
    [{ dueDate: "2026-11-28" }, "28/11"],
    [{ dueDate: "2026-11-28", dueTime: "14:30" }, "28/11 14:30"],
    [{ dueDate: "2027-01-05" }, "05/01/2027"],
    [{ completedAt: "2026-11-26T02:30:00Z" }, "Concluída 25/11"],
    [{ completedAt: "2025-12-31T12:00:00Z" }, "Concluída 31/12/2025"],
    [{ dueDate: "2026-11-26", dueTime: "14:30", listName: "Casa" }, "Hoje · 14:30 · Casa"],
    [{ dueDate: "2026-11-26", listName: "Casa" }, "Hoje · Casa"],
    [{ completedAt: "2026-11-25T12:00:00Z", listName: "Casa" }, "Concluída 25/11 · Casa"],
    [{ listName: "Casa" }, "Casa"],
    [{}, ""],
  ])("%o dá %j", (fields, expected) => {
    expect(taskDetail(task("t", fields), TODAY)).toBe(expected);
  });
});

describe("paginate", () => {
  const items = [1, 2, 3, 4, 5];

  it("corta de 4 em 4", () => {
    expect(paginate(items, 1)).toEqual({ items: [1, 2, 3, 4], page: 1, pageCount: 2 });
    expect(paginate(items, 2)).toEqual({ items: [5], page: 2, pageCount: 2 });
    expect(paginate([1, 2, 3, 4], 1).pageCount).toBe(1);
  });

  it("leva uma página fora do intervalo para a que existe", () => {
    expect(paginate(items, 3).page).toBe(2);
    expect(paginate(items, 0).page).toBe(1);
    expect(paginate([], 3)).toEqual({ items: [], page: 1, pageCount: 1 });
  });
});

describe("summarizeTasks (SPEC-70, CA2)", () => {
  it("divide as abertas por prazo e soma os filtros", () => {
    const groups = groupTasks(
      [
        task("a", { dueDate: "2026-11-20" }),
        task("h1", { dueDate: TODAY }),
        task("h2", { dueDate: TODAY, dueTime: "09:00" }),
        task("f", { dueDate: "2026-12-01" }),
        task("s"),
        task("c", { dueDate: "2026-11-20", completedAt: "2026-11-25T12:00:00Z" }),
      ],
      TODAY,
    );
    expect(summarizeTasks(groups)).toEqual({
      pending: 5,
      overdue: 1,
      today: 2,
      future: 1,
      undated: 1,
    });
  });

  it("sem tarefas, ou só com concluídas, é tudo zero", () => {
    const zero = { pending: 0, overdue: 0, today: 0, future: 0, undated: 0 };
    expect(summarizeTasks(groupTasks([], TODAY))).toEqual(zero);
    expect(
      summarizeTasks(groupTasks([task("c", { completedAt: "2026-11-25T12:00:00Z" })], TODAY)),
    ).toEqual(zero);
  });
});
