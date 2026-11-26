import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Kairo falso do e2e (SPEC-15): responde a API v1 no envelope `{ data, syncedAt }`, confere o
// token e registra as chamadas. Rodado pelo Playwright com `node e2e/fake-kairo.ts`, que passa
// a porta e o token de teste (e2e/kairo.ts) pelo ambiente. Sem dependências.

const port = Number(process.env.FAKE_KAIRO_PORT);
const token = process.env.FAKE_KAIRO_TOKEN;
if (!port || !token) throw new Error("Defina FAKE_KAIRO_PORT e FAKE_KAIRO_TOKEN");

type Task = {
  id: string;
  dueDate: string | null;
  completedAt: string | null;
  [key: string]: unknown;
};
type Event = {
  id: string;
  startDate: string;
  endDate: string;
  [key: string]: unknown;
};
type State = {
  tasks: Task[];
  lists: unknown[];
  events: Event[];
  tasksStatus: number | null;
  eventsStatus: number | null;
  // Resposta da próxima conclusão, uma só vez: um status de falha e, com ele, o `Retry-After`.
  completeStatus: number | null;
  completeRetryAfter: string | null;
};
type Call = {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
};

const emptyState = (): State => ({
  tasks: [],
  lists: [],
  events: [],
  tasksStatus: null,
  eventsStatus: null,
  completeStatus: null,
  completeRetryAfter: null,
});

let state = emptyState();
let calls: Call[] = [];

function send(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  response.writeHead(status, { "Content-Type": "application/json", ...headers });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage) {
  let text = "";
  request.setEncoding("utf8");
  for await (const chunk of request) text += chunk;
  return text;
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const method = request.method ?? "GET";
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;

  if (path === "/__control/state" && method === "POST") {
    state = { ...emptyState(), ...(JSON.parse(await readBody(request)) as Partial<State>) };
    return send(response, 200, {});
  }
  if (path === "/__control/calls") return send(response, 200, calls);
  if (path === "/__control/reset" && method === "POST") {
    state = emptyState();
    calls = [];
    return send(response, 200, {});
  }

  const authorization = request.headers.authorization ?? null;
  calls.push({ method, path, query: url.search, authorization });
  if (authorization !== `Bearer ${token}`) return send(response, 401, { error: "unauthorized" });

  const page = (data: unknown[]) => ({ data, syncedAt: new Date().toISOString() });
  if (method === "GET" && path === "/api/v1/tarefas") {
    if (state.tasksStatus) return send(response, state.tasksStatus, { error: "falha de teste" });
    return send(response, 200, page(state.tasks));
  }
  if (method === "GET" && path === "/api/v1/listas") {
    return send(response, 200, page(state.lists));
  }
  if (method === "GET" && path === "/api/v1/eventos") {
    if (state.eventsStatus) return send(response, state.eventsStatus, { error: "falha de teste" });
    const inicio = url.searchParams.get("inicio");
    const fim = url.searchParams.get("fim");
    const filtered =
      inicio && fim
        ? state.events.filter((event) => {
            const effectiveEnd = event.endDate < event.startDate ? event.startDate : event.endDate;
            return event.startDate <= fim && effectiveEnd >= inicio;
          })
        : state.events;
    return send(response, 200, page(filtered));
  }
  const completion = /^\/api\/v1\/tarefas\/([^/]+)\/concluir$/.exec(path);
  if (method === "POST" && completion) {
    return complete(
      response,
      decodeURIComponent(completion[1]),
      url.searchParams.get("vencimento"),
    );
  }
  return send(response, 404, { error: "not_found" });
}

// Conclusão no kairo: a tarefa precisa existir, ser deste usuário e, com `vencimento`, ter essa
// data (404 caso contrário, como a v1 de verdade). Concluir não reabre nada.
function complete(response: ServerResponse, id: string, vencimento: string | null) {
  if (state.completeStatus) {
    const status = state.completeStatus;
    const retryAfter = state.completeRetryAfter;
    state.completeStatus = null;
    state.completeRetryAfter = null;
    return send(
      response,
      status,
      { error: "falha de teste" },
      retryAfter ? { "Retry-After": retryAfter } : {},
    );
  }
  const index = state.tasks.findIndex((task) => task.id === id);
  const task = state.tasks[index];
  if (!task || (vencimento !== null && task.dueDate !== vencimento)) {
    return send(response, 404, { error: "not_found" });
  }
  // Concluir de novo é idempotente: 200 com o próprio registro e `next` nulo.
  if (task.completedAt) {
    return send(response, 200, { data: task, next: null, syncedAt: new Date().toISOString() });
  }
  const data = { ...task, completedAt: new Date().toISOString() };
  state.tasks[index] = data;
  return send(response, 200, { data, next: null, syncedAt: new Date().toISOString() });
}

createServer((request, response) => {
  handle(request, response).catch(() => send(response, 400, { error: "bad_request" }));
}).listen(port, "127.0.0.1");
