import { requireSession } from "@/lib/auth/session";
import { getKairoClient } from "@/lib/kairo/client";
import { KairoError } from "@/lib/kairo/errors";
import type { KairoErrorCode, KairoList, KairoTask } from "@/lib/kairo/types";
import { byCompletion } from "@/lib/tasks/group";
import type { TaskItem, TasksResponse } from "@/lib/tasks/types";

// Tarefas do kairo para o painel (SPEC-15, ADR 0006). Erros no formato do ADR 0007.
export const dynamic = "force-dynamic";

// As concluídas crescem sem limite no kairo: só as mais recentes vão para o navegador.
const MAX_COMPLETED = 50;

const headers = { "Cache-Control": "no-store" };

// `invalid_request` aqui é erro de contrato entre o skopia e o kairo. `forbidden` e `not_found`
// só saem da conclusão (SPEC-16): a leitura nunca os produz.
const FAILURES: Record<KairoErrorCode, { status: number; error: string }> = {
  unauthorized: { status: 403, error: "kairo_unauthorized" },
  forbidden: { status: 403, error: "kairo_unauthorized" },
  not_found: { status: 502, error: "kairo_invalid_response" },
  not_configured: { status: 503, error: "kairo_not_configured" },
  rate_limited: { status: 429, error: "kairo_rate_limited" },
  unavailable: { status: 502, error: "kairo_unavailable" },
  invalid_response: { status: 502, error: "kairo_invalid_response" },
  invalid_request: { status: 502, error: "kairo_invalid_response" },
};

// O corpo leva só o código: nunca o token, a mensagem ou o corpo do kairo.
function failure(status: number, error: string) {
  return Response.json({ error }, { status, headers });
}

function toItems(tasks: KairoTask[], lists: KairoList[]): TaskItem[] {
  const listNames = new Map(
    lists.filter((list) => !list.deletedAt).map((list) => [list.id, list.name]),
  );
  return tasks.map((task) => ({
    id: task.id,
    title: task.title,
    dueDate: task.dueDate,
    dueTime: task.dueTime,
    listName: (task.listId && listNames.get(task.listId)) || null,
    repeat: task.repeat,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
  }));
}

export async function GET(request: Request) {
  try {
    await requireSession();
  } catch {
    return failure(401, "unauthorized");
  }

  try {
    const client = getKairoClient();
    const { signal } = request;
    const [tasks, lists] = await Promise.all([
      client.listTasks({ signal }),
      client.listLists({ signal }),
    ]);

    const kept = tasks.data.filter((task) => !task.deletedAt);
    const open = kept.filter((task) => !task.completedAt);
    const completed = kept.filter((task) => task.completedAt).sort(byCompletion);
    const body: TasksResponse = {
      tasks: toItems([...open, ...completed.slice(0, MAX_COMPLETED)], lists.data),
      completedTruncated: completed.length > MAX_COMPLETED,
      syncedAt: tasks.syncedAt,
    };
    return Response.json(body, { headers });
  } catch (error) {
    if (error instanceof KairoError) {
      const { status, error: code } = FAILURES[error.code];
      return failure(status, code);
    }
    return failure(500, "internal");
  }
}
