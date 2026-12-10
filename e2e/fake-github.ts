import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// GitHub falso do e2e (SPEC-85): responde ao POST /graphql da Central de Atenção com os
// repositórios montados por teste, confere o token e registra as chamadas. Repositório que o
// teste não cadastrou volta como NOT_FOUND, como no GitHub.

const port = Number(process.env.FAKE_GITHUB_PORT);
const token = process.env.FAKE_GITHUB_TOKEN;
if (!port || !token) throw new Error("Defina FAKE_GITHUB_PORT e FAKE_GITHUB_TOKEN");

type RepoEntry = Record<string, unknown> | "forbidden";

type State = {
  viewer: string;
  repos: Record<string, RepoEntry>;
  // Força uma resposta HTTP de erro (ex.: 401, 502) ou o limite (429 com retry-after).
  status: number | null;
  retryAfter: number | null;
  remaining: number;
  // Repositórios que o token enxerga (`viewer.repositories`, SPEC-91), já na ordem do push.
  tokenRepos: TokenRepo[];
};

type TokenRepo = {
  nameWithOwner: string;
  isPrivate: boolean;
  isArchived: boolean;
  pushedAt: string;
};

type Call = { authorization: string | null; repos: string[]; mutation: boolean };

const emptyState = (): State => ({
  viewer: "fernando",
  repos: {},
  status: null,
  retryAfter: null,
  remaining: 4999,
  tokenRepos: [],
});

let state = emptyState();
let calls: Call[] = [];
// Chamadas da lista do token, à parte: abrir /settings não conta como consulta da Central.
let tokenCalls = 0;

function sendJson(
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
  const path = new URL(request.url ?? "/", "http://localhost").pathname;

  if (path === "/__control/state" && method === "POST") {
    const body = JSON.parse(await readBody(request)) as Partial<State>;
    state = { ...emptyState(), ...body };
    return sendJson(response, 200, {});
  }
  if (path === "/__control/calls") return sendJson(response, 200, calls);
  if (path === "/__control/token-calls") return sendJson(response, 200, { count: tokenCalls });
  if (path === "/__control/reset" && method === "POST") {
    state = emptyState();
    calls = [];
    tokenCalls = 0;
    return sendJson(response, 200, {});
  }

  if (path !== "/graphql" || method !== "POST") {
    return sendJson(response, 404, { message: "Not Found" });
  }

  const body = JSON.parse(await readBody(request)) as {
    query?: string;
    variables?: Record<string, string>;
  };
  const variables = body.variables ?? {};
  const tokenQuery = /\bquery TokenRepositories\b/.test(body.query ?? "");
  const repos: string[] = [];
  for (let i = 0; `o${i}` in variables; i += 1) {
    repos.push(`${variables[`o${i}`]}/${variables[`n${i}`]}`);
  }
  const authorization = request.headers.authorization ?? null;
  if (tokenQuery) tokenCalls += 1;
  else calls.push({ authorization, repos, mutation: /\bmutation\b/i.test(body.query ?? "") });

  if (authorization !== `Bearer ${token}`) {
    return sendJson(response, 401, { message: "Bad credentials" });
  }
  if (state.status === 429 || state.retryAfter !== null) {
    return sendJson(
      response,
      429,
      { message: "rate limited" },
      { "retry-after": String(state.retryAfter ?? 60) },
    );
  }
  if (state.status !== null) return sendJson(response, state.status, { message: "erro" });

  if (tokenQuery) {
    const first = Number(variables.first) || 100;
    return sendJson(response, 200, {
      data: {
        viewer: {
          repositories: {
            totalCount: state.tokenRepos.length,
            nodes: state.tokenRepos.slice(0, first),
          },
        },
      },
    });
  }

  const data: Record<string, unknown> = {
    viewer: { login: state.viewer },
    rateLimit: {
      cost: 1,
      remaining: state.remaining,
      resetAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    },
  };
  const errors: { type: string; path: string[]; message: string }[] = [];
  repos.forEach((fullName, index) => {
    const alias = `r${index}`;
    const entry = state.repos[fullName.toLowerCase()];
    if (entry === undefined) {
      data[alias] = null;
      errors.push({ type: "NOT_FOUND", path: [alias], message: "Could not resolve" });
    } else if (entry === "forbidden") {
      data[alias] = null;
      errors.push({ type: "FORBIDDEN", path: [alias], message: "Resource not accessible" });
    } else {
      data[alias] = entry;
    }
  });
  return sendJson(response, 200, errors.length > 0 ? { data, errors } : { data });
}

createServer((request, response) => {
  handle(request, response).catch(() => sendJson(response, 400, { message: "bad_request" }));
}).listen(port, "127.0.0.1", () => {
  console.log(`fake-github listening on ${port}`);
});
