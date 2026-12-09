import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Windy falso do e2e (SPEC-41): responde /embed.html, registra as chamadas e permite
// atrasar ou travar a resposta para testar timeout de 15 s sem rede externa.

const port = Number(process.env.FAKE_WINDY_PORT);
if (!port) throw new Error("Defina FAKE_WINDY_PORT");

type State = {
  delayMs: number | null;
  hang: boolean;
};

type Call = {
  method: string;
  path: string;
  query: string;
  lat: string | null;
  lon: string | null;
  overlay: string | null;
};

const emptyState = (): State => ({ delayMs: null, hang: false });

let state = emptyState();
let calls: Call[] = [];

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function sendHtml(response: ServerResponse, status: number, html: string) {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
  response.end(html);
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
    const body = JSON.parse(await readBody(request)) as Partial<State>;
    state = { ...emptyState(), ...body };
    return sendJson(response, 200, {});
  }
  if (path === "/__control/calls") return sendJson(response, 200, calls);
  if (path === "/__control/reset" && method === "POST") {
    state = emptyState();
    calls = [];
    return sendJson(response, 200, {});
  }

  calls.push({
    method,
    path,
    query: url.search,
    lat: url.searchParams.get("lat"),
    lon: url.searchParams.get("lon"),
    overlay: url.searchParams.get("overlay"),
  });

  if (path !== "/embed.html") return sendJson(response, 404, { error: "not_found" });
  if (state.hang) return;
  if (state.delayMs && state.delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, state.delayMs ?? 0));
  }

  const lat = url.searchParams.get("lat") ?? "";
  const lon = url.searchParams.get("lon") ?? "";
  const overlay = url.searchParams.get("overlay") ?? "wind";
  return sendHtml(
    response,
    200,
    // Fundo que lembra um mapa (gradientes e linhas em CSS, sem imagem nem rede), para as
    // capturas da SPEC-71 mostrarem o mapa como protagonista.
    `<!doctype html><html lang="pt-BR"><body style="margin:0;height:100vh;padding:12px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:#eef3f8;font-family:sans-serif;background:radial-gradient(ellipse 30% 22% at 38% 58%,rgba(230,70,40,.85),rgba(240,200,40,.6) 45%,rgba(40,190,90,.45) 70%,transparent 100%),radial-gradient(ellipse 22% 16% at 72% 30%,rgba(60,200,110,.55),rgba(40,110,220,.35) 60%,transparent 100%),radial-gradient(ellipse 40% 30% at 15% 20%,rgba(40,110,220,.35),transparent 70%),repeating-linear-gradient(115deg,rgba(150,220,255,.10) 0 2px,transparent 2px 26px),linear-gradient(160deg,#16324a,#0b1d2e 55%,#0a2a3a)"><div><strong>Windy Fake</strong> · ${overlay} (${lat}, ${lon})</div><a href="https://www.windy.com" target="_blank" rel="noopener noreferrer" style="color:#ffffff;font-weight:700;align-self:flex-start">Windy.com</a></body></html>`,
  );
}

createServer((request, response) => {
  handle(request, response).catch(() => sendJson(response, 400, { error: "bad_request" }));
}).listen(port, "127.0.0.1", () => {
  console.log(`fake-windy listening on ${port}`);
});
