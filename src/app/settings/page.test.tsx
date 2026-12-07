import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { DEFAULT_NIGHT_MODE } from "@/lib/preferences/night-mode";
import { DEFAULT_POMODORO_DURATIONS } from "@/lib/preferences/pomodoro-durations";
import { DEFAULT_PRODUCTIVITY_ALERTS } from "@/lib/preferences/productivity-alerts";

import SettingsPage from "./page";

vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn(async () => ({ user: { id: "user-1" } })),
}));
vi.mock("@/lib/preferences/current", () => ({
  getCurrentPreferences: vi.fn(async () => ({
    theme: "dark",
    accent: "green",
    panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "today" },
    clocks: [],
    weatherLocation: null,
    nightMode: DEFAULT_NIGHT_MODE,
    pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
    productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
    identity: "cockpit",
    accentChoice: "identity",
    invalid: [],
  })),
}));
vi.mock("@/lib/spotify/config", () => ({ getSpotifyConfig: () => null }));
vi.mock("@/lib/spotify/store", () => ({ readSpotifyConnection: vi.fn(async () => null) }));
vi.mock("./actions", () => ({ savePreferences: vi.fn() }));
vi.mock("./settings-form", () => ({
  SettingsForm: ({ accent }: { accent: string }) => (
    <div data-testid="settings-form" data-accent={accent} />
  ),
}));
vi.mock("@/components/spotify/spotify-settings-section", () => ({
  SpotifySettingsSection: () => <div data-testid="spotify-settings" />,
}));
vi.mock("../sign-out-button", () => ({
  SignOutButton: () => <button type="button">Sair</button>,
}));

afterEach(cleanup);

test("aplica os quatro safe-area-inset-* independentemente no <main> de /settings (CA6)", async () => {
  render(await SettingsPage());

  const main = screen.getByRole("main");
  const classes = main.className.split(/\s+/);

  expect(classes).toContain("pt-[max(0.5rem,env(safe-area-inset-top))]");
  expect(classes).toContain("pr-[max(1rem,env(safe-area-inset-right))]");
  expect(classes).toContain("pb-[max(1.5rem,env(safe-area-inset-bottom))]");
  expect(classes).toContain("pl-[max(1rem,env(safe-area-inset-left))]");
  expect(main.className).not.toContain("px-[max(1rem,env(safe-area-inset-left))]");
});

test("com a Cor da identidade guardada, o formulário recebe a cor do Cabine atual (verde) (CA5 da SPEC-63)", async () => {
  render(await SettingsPage());

  expect(screen.getByTestId("settings-form").getAttribute("data-accent")).toBe("green");
});
