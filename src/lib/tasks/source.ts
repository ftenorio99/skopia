import { defineSource } from "@/lib/runtime/define-source";
import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { fetchTasks } from "./fetch-tasks";

// Com cache de leitura: vale a pena ver a lista antiga quando o kairo falha (ADR 0004).
export const tasksSource = defineSource({
  key: "tasks",
  fetcher: fetchTasks,
  ...refreshPolicies.tasks,
  cache: true,
});
