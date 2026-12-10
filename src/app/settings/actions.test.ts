import { afterEach, expect, test, vi } from "vitest";

import { requireSession } from "@/lib/auth/session";
import { DEFAULT_NIGHT_MODE } from "@/lib/preferences/night-mode";
import { DEFAULT_POMODORO_DURATIONS } from "@/lib/preferences/pomodoro-durations";
import { DEFAULT_PRODUCTIVITY_ALERTS } from "@/lib/preferences/productivity-alerts";
import { saveUserPreferences } from "@/lib/preferences/store";

import { savePreferences } from "./actions";

const cookieSet = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: cookieSet }) }));
vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/preferences/store", () => ({ saveUserPreferences: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
});

function validForm() {
  const data = new FormData();
  data.append("identity", "ambient");
  data.append("theme", "light");
  data.append("accent", "blue");
  for (const id of [
    "tasks",
    "today",
    "agenda",
    "weather",
    "productivity",
    "spotify",
    "windy",
    "attention",
  ])
    data.append("order", id);
  data.append("hidden", "agenda");
  data.append("initial", "today");
  data.append("nightStart", "22:00");
  data.append("nightEnd", "06:00");
  data.append("pomodoroFocus", "25");
  data.append("pomodoroShortBreak", "5");
  data.append("pomodoroLongBreak", "15");
  data.append("productivityAlertMode", "visual-sound");
  return data;
}

test("sem sessão, rejeita sem tocar no banco (CA15)", async () => {
  vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));

  await expect(savePreferences({ status: "idle" }, validForm())).rejects.toThrow("Não autenticado");
  expect(saveUserPreferences).not.toHaveBeenCalled();
  expect(cookieSet).not.toHaveBeenCalled();
});

test("grava no usuário da sessão e ignora um userId no formulário (CA15)", async () => {
  vi.mocked(requireSession).mockResolvedValue({ user: { id: "user-1" } } as never);
  const data = validForm();
  data.append("userId", "outro");

  expect(await savePreferences({ status: "idle" }, data)).toEqual({ status: "saved" });
  expect(saveUserPreferences).toHaveBeenCalledWith("user-1", {
    theme: "light",
    accent: "blue",
    panels: {
      order: [
        "tasks",
        "today",
        "agenda",
        "weather",
        "productivity",
        "spotify",
        "windy",
        "attention",
      ],
      hidden: ["agenda"],
      initial: "today",
    },
    clocks: [],
    weatherLocation: null,
    nightMode: DEFAULT_NIGHT_MODE,
    pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
    productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
    attentionRepos: [],
    identity: "ambient",
  });
});

test("com envio inválido, devolve o motivo e não grava (CA11)", async () => {
  vi.mocked(requireSession).mockResolvedValue({ user: { id: "user-1" } } as never);
  const data = validForm();
  data.set("theme", "<script>alert(1)</script>");

  expect(await savePreferences({ status: "idle" }, data)).toEqual({
    status: "error",
    message: "Não foi possível salvar: o tema escolhido é inválido.",
  });
  expect(saveUserPreferences).not.toHaveBeenCalled();
});

test("depois de salvar, grava o cookie de identidade do login (CA4 da SPEC-72)", async () => {
  vi.mocked(requireSession).mockResolvedValue({ user: { id: "user-1" } } as never);
  const data = validForm();
  data.set("identity", "precision");

  await savePreferences({ status: "idle" }, data);
  expect(cookieSet).toHaveBeenCalledWith(
    "skopia-identity",
    "precision",
    expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }),
  );
});

test("com envio inválido, não grava o cookie (CA4 da SPEC-72)", async () => {
  vi.mocked(requireSession).mockResolvedValue({ user: { id: "user-1" } } as never);
  const data = validForm();
  data.set("identity", "<script>");

  await savePreferences({ status: "idle" }, data);
  expect(cookieSet).not.toHaveBeenCalled();
});
