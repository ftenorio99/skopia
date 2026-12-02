import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";

import { getCurrentPreferences } from "@/lib/preferences/current";
import { DEFAULT_NIGHT_MODE } from "@/lib/preferences/night-mode";
import { DEFAULT_POMODORO_DURATIONS } from "@/lib/preferences/pomodoro-durations";
import { DEFAULT_PRODUCTIVITY_ALERTS } from "@/lib/preferences/productivity-alerts";

import RootLayout from "./layout";
import { PreferencesAlert } from "./preferences-alert";

vi.mock("next/font/google", () => ({
  Atkinson_Hyperlegible_Next: () => ({ variable: "font-sans-var" }),
  Atkinson_Hyperlegible_Mono: () => ({ variable: "font-mono-var" }),
}));
vi.mock("@/lib/preferences/current", () => ({ getCurrentPreferences: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
});

type HtmlProps = { lang: string; className: string; "data-accent": string; children: ReactNode };
type BodyProps = { children: ReactNode[] };

function preferences(overrides: Partial<Awaited<ReturnType<typeof getCurrentPreferences>>>) {
  vi.mocked(getCurrentPreferences).mockResolvedValue({
    theme: "dark",
    accent: "green",
    panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "today" },
    clocks: [],
    weatherLocation: null,
    nightMode: DEFAULT_NIGHT_MODE,
    pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
    productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
    invalid: [],
    ...overrides,
  });
}

async function renderLayout() {
  const html = (await RootLayout({ children: "conteúdo" })) as ReactElement<HtmlProps>;
  const body = html.props.children as ReactElement<BodyProps>;
  const alert = body.props.children.find(
    (child): child is ReactElement<{ invalid: string[] }> =>
      isValidElement(child) && child.type === PreferencesAlert,
  );
  return { html, alert };
}

test("sem preferências, declara lang pt-BR, o tema escuro e a cor verde (CA2)", async () => {
  preferences({});
  const { html, alert } = await renderLayout();

  expect(html.props.lang).toBe("pt-BR");
  expect(html.props.className.split(" ")).toContain("dark");
  expect(html.props["data-accent"]).toBe("green");
  expect(alert?.props.invalid).toEqual([]);
});

test("aplica o tema claro e a cor salvos no <html> (CA4, CA5)", async () => {
  preferences({ theme: "light", accent: "blue" });
  const { html } = await renderLayout();

  const classes = html.props.className.split(" ");
  expect(classes).toContain("light");
  expect(classes).not.toContain("dark");
  expect(html.props["data-accent"]).toBe("blue");
});

test("passa os campos inválidos ao alerta (CA8)", async () => {
  preferences({ invalid: ["theme"] });
  const { alert } = await renderLayout();

  expect(alert?.props.invalid).toEqual(["theme"]);
});
