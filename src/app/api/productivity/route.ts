import { requireSession } from "@/lib/auth/session";
import { MAX_BODY_BYTES, parseProductivityRequest } from "@/lib/productivity/request";
import { readProductivity, runProductivityAction } from "@/lib/productivity/store";

// Pomodoro e timer do usuário da sessão (SPEC-37). Erros no formato do ADR 0007.
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

function failure(status: number, error: string) {
  return Response.json({ error }, { status, headers });
}

async function userId(): Promise<string | null> {
  try {
    const session = await requireSession();
    return session.user.id;
  } catch {
    return null;
  }
}

// Só o usuário da sessão: um `userId` na query é ignorado.
export async function GET() {
  const id = await userId();
  if (!id) return failure(401, "unauthorized");
  try {
    return Response.json(await readProductivity(id), { headers });
  } catch {
    return failure(500, "internal");
  }
}

function isJson(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  return type.split(";")[0].trim().toLowerCase() === "application/json";
}

// Corpo JSON de até 1 KB; `null` para qualquer corpo recusado.
async function readBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!isJson(request) || declared > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const id = await userId();
  if (!id) return failure(401, "unauthorized");

  const action = parseProductivityRequest(await readBody(request));
  if (!action) return failure(400, "invalid_request");

  try {
    return Response.json(await runProductivityAction(id, action), { headers });
  } catch {
    return failure(500, "internal");
  }
}
