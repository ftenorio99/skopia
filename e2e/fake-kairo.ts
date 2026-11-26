import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Kairo falso do e2e (SPEC-15): responde a API v1 no envelope `{ data, syncedAt }`, confere o
// token e registra as chamadas. Rodado pelo Playwright com `node e2e/fake-kairo.ts`, que passa
// a porta e o token de teste (e2e/kairo.ts) pelo ambiente. Sem dependências.

const port = Number(process.env.FAKE_KAIRO_PORT);
const token = process.env.FAKE_KAIRO_TOKEN;
if (!port || !token) throw new Error("Defina FAKE_KAIRO_PORT e FAKE_KAIRO_TOKEN");

type State = { tasks: unknown[]; lists: unknown[]; tasksStatus: number | null };
type Call = { method: string; path: string; authorization: string | null };

const emptyState = (): State => ({ tasks: [], lists: [], tasksStatus: null });

let state = emptyState();
let calls: Call[] = [];

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" });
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
  const path = new URL(request.url ?? "/", "http://localhost").pathname;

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
  calls.push({ method, path, authorization });
  if (authorization !== `Bearer ${token}`) return send(response, 401, { error: "unauthorized" });

  const page = (data: unknown[]) => ({ data, syncedAt: new Date().toISOString() });
  if (method === "GET" && path === "/api/v1/tarefas") {
    if (state.tasksStatus) return send(response, state.tasksStatus, { error: "falha de teste" });
    return send(response, 200, page(state.tasks));
  }
  if (method === "GET" && path === "/api/v1/listas") {
    return send(response, 200, page(state.lists));
  }
  return send(response, 404, { error: "not_found" });
}

createServer((request, response) => {
  handle(request, response).catch(() => send(response, 400, { error: "bad_request" }));
}).listen(port, "127.0.0.1");
