import { expect, it } from "vitest";

import { fetchTasks } from "./fetch-tasks";
import { tasksSource } from "./source";

it("a fonte tasks atualiza a cada 1 min, fica velha em 3 min e usa o cache (CA6)", () => {
  expect(tasksSource).toMatchObject({
    key: "tasks",
    intervalMs: 60_000,
    staleAfterMs: 180_000,
    cache: true,
  });
  expect(tasksSource.fetcher).toBe(fetchTasks);
});
