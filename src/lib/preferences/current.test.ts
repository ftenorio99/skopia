import { afterEach, expect, test, vi } from "vitest";

import { getSession } from "@/lib/auth/session";

import { getCurrentPreferences } from "./current";
import { getUserPreferences } from "./store";

const cookieValue = vi.hoisted(() => ({ current: undefined as string | undefined }));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) =>
      name === "skopia-identity" && cookieValue.current !== undefined
        ? { name, value: cookieValue.current }
        : undefined,
  }),
}));
vi.mock("@/lib/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("./store", () => ({ getUserPreferences: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
  cookieValue.current = undefined;
});

test("sem sessão e sem cookie, vale cockpit sem consultar a tabela (CA4)", async () => {
  vi.mocked(getSession).mockResolvedValue(null);
  const preferences = await getCurrentPreferences();
  expect(preferences.identity).toBe("cockpit");
  expect(preferences.invalid).toEqual([]);
  expect(getUserPreferences).not.toHaveBeenCalled();
});

test("sem sessão, usa a identidade do cookie (CA4)", async () => {
  vi.mocked(getSession).mockResolvedValue(null);
  cookieValue.current = "precision";
  const preferences = await getCurrentPreferences();
  expect(preferences.identity).toBe("precision");
  expect(preferences.theme).toBe("dark");
});

test("sem sessão, cookie forjado vira cockpit sem alerta (CA4)", async () => {
  vi.mocked(getSession).mockResolvedValue(null);
  cookieValue.current = "<script>alert(1)</script>";
  const preferences = await getCurrentPreferences();
  expect(preferences.identity).toBe("cockpit");
  expect(preferences.invalid).toEqual([]);
});

test("com sessão, o cookie não muda a identidade salva (CA4)", async () => {
  vi.mocked(getSession).mockResolvedValue({ user: { id: "user-1" } } as never);
  vi.mocked(getUserPreferences).mockResolvedValue({ identity: "ambient" } as never);
  cookieValue.current = "precision";
  const preferences = await getCurrentPreferences();
  expect(preferences.identity).toBe("ambient");
});
