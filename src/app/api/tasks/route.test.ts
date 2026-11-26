// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireSession, type Session } from "@/lib/auth/session";
import { getKairoClient, type KairoClient } from "@/lib/kairo/client";
import { KairoError } from "@/lib/kairo/errors";
import type { KairoErrorCode, KairoList, KairoTask } from "@/lib/kairo/types";

import { GET } from "./route";

vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/kairo/client", () => ({ getKairoClient: vi.fn() }));

const TOKEN = "token-de-teste-que-nao-pode-vazar";
const SYNCED_AT = "2026-11-26T12:00:00Z";

function task(id: string, fields: Partial<KairoTask> = {}): KairoTask {
  return {
    id,
    title: `Tarefa ${id}`,
    description: "descrição que não vai ao navegador",
    dueDate: null,
    dueTime: null,
    listId: null,
    repeat: null,
    repeatUntil: null,
    completedAt: null,
    createdAt: "2026-11-01T12:00:00Z",
    updatedAt: "2026-11-02T12:00:00Z",
    deletedAt: null,
    ...fields,
  };
}

function list(id: string, name: string, deletedAt: string | null = null): KairoList {
  return { id, name, createdAt: SYNCED_AT, updatedAt: SYNCED_AT, deletedAt };
}

// Concluída `index` minutos depois da meia-noite: quanto maior, mais recente.
function completed(index: number) {
  const completedAt = new Date(Date.UTC(2026, 10, 20, 0, index)).toISOString();
  return task(`done-${index}`, { completedAt });
}

const listTasks = vi.fn<KairoClient["listTasks"]>();
const listLists = vi.fn<KairoClient["listLists"]>();

function answer(tasks: KairoTask[], lists: KairoList[] = []) {
  listTasks.mockResolvedValue({ data: tasks, syncedAt: SYNCED_AT });
  listLists.mockResolvedValue({ data: lists, syncedAt: "2026-11-26T13:00:00Z" });
}

const request = () => new Request("http://localhost/api/tasks");

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({} as Session);
  listTasks.mockReset();
  listLists.mockReset();
  answer([]);
  vi.mocked(getKairoClient)
    .mockReset()
    .mockReturnValue({ listTasks, listLists } as unknown as KairoClient);
});

describe("GET /api/tasks", () => {
  it("sem sessão responde 401 sem chamar o kairo (CA1)", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(getKairoClient).not.toHaveBeenCalled();
    expect(listTasks).not.toHaveBeenCalled();
    expect(listLists).not.toHaveBeenCalled();
  });

  it("responde só os campos do painel, com o nome da lista e sem as excluídas (CA2)", async () => {
    answer(
      [
        task("a", {
          listId: "home",
          dueDate: "2026-11-27",
          dueTime: "10:00",
          repeat: "weekly",
        }),
        task("b"),
        task("c", { listId: "missing" }),
        task("d", { listId: "old" }),
        task("e", { deletedAt: SYNCED_AT }),
        task("f", { completedAt: SYNCED_AT, deletedAt: SYNCED_AT }),
      ],
      [list("home", "Casa"), list("old", "Antiga", SYNCED_AT)],
    );
    const incoming = request();

    const response = await GET(incoming);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(listTasks).toHaveBeenCalledExactlyOnceWith({ signal: incoming.signal });
    expect(listLists).toHaveBeenCalledExactlyOnceWith({ signal: incoming.signal });
    const body = await response.json();
    expect(Object.keys(body).sort()).toEqual(["completedTruncated", "syncedAt", "tasks"]);
    expect(body.syncedAt).toBe(SYNCED_AT);
    expect(body.tasks[0]).toStrictEqual({
      id: "a",
      title: "Tarefa a",
      dueDate: "2026-11-27",
      dueTime: "10:00",
      listName: "Casa",
      repeat: "weekly",
      completedAt: null,
      createdAt: "2026-11-01T12:00:00Z",
    });
    expect(body.tasks.map((item: { id: string; listName: string | null }) => item.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
    expect(body.tasks.slice(1).map((item: { listName: string | null }) => item.listName)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it.each([
    [0, 0, false],
    [50, 50, false],
    [51, 50, true],
  ])("com %i concluídas envia %i e truncado %s (CA3)", async (total, sent, truncated) => {
    answer(Array.from({ length: total }, (_, index) => completed(index)));

    const body = await (await GET(request())).json();

    expect(body.tasks).toHaveLength(sent);
    expect(body.completedTruncated).toBe(truncated);
  });

  it("corta as concluídas mais antigas e nunca as abertas (CA3)", async () => {
    const done = Array.from({ length: 51 }, (_, index) => completed(index));
    const open = Array.from({ length: 200 }, (_, index) => task(`open-${index}`));
    // A mais antiga vem no meio, para a ordem do kairo não decidir o corte.
    answer([...done.slice(25), ...open, ...done.slice(0, 25)]);

    const body = await (await GET(request())).json();

    const sentIds = body.tasks.map((item: { id: string }) => item.id);
    expect(sentIds.filter((id: string) => id.startsWith("open-"))).toHaveLength(200);
    expect(sentIds.filter((id: string) => id.startsWith("done-"))).toHaveLength(50);
    expect(sentIds).not.toContain("done-0");
    expect(sentIds).toContain("done-1");
  });

  const kairoCases: [KairoErrorCode, number, string][] = [
    ["unauthorized", 403, "kairo_unauthorized"],
    ["not_configured", 503, "kairo_not_configured"],
    ["rate_limited", 429, "kairo_rate_limited"],
    ["unavailable", 502, "kairo_unavailable"],
    ["invalid_response", 502, "kairo_invalid_response"],
    ["invalid_request", 502, "kairo_invalid_response"],
  ];

  async function expectFailure(status: number, error: string) {
    const response = await GET(request());
    const text = await response.text();

    expect(response.status).toBe(status);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(JSON.parse(text)).toStrictEqual({ error });
    expect(text).not.toContain(TOKEN);
  }

  const failing = (code: KairoErrorCode) =>
    new KairoError(code, { detail: TOKEN, hint: TOKEN, status: 400 });

  describe.each(kairoCases)("KairoError %s (CA4)", (code, status, error) => {
    it("nas tarefas", async () => {
      listTasks.mockRejectedValue(failing(code));
      await expectFailure(status, error);
    });

    it("só nas listas", async () => {
      listLists.mockRejectedValue(failing(code));
      await expectFailure(status, error);
    });

    it("ao montar o cliente", async () => {
      vi.mocked(getKairoClient).mockImplementation(() => {
        throw failing(code);
      });
      await expectFailure(status, error);
    });
  });

  it("um erro que não é do kairo vira 500 internal (CA4)", async () => {
    listTasks.mockRejectedValue(new Error(`falhou com ${TOKEN}`));
    await expectFailure(500, "internal");
  });
});
