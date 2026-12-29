import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";

import { getCurrentPreferences } from "@/lib/preferences/current";
import { DEFAULT_NIGHT_MODE } from "@/lib/preferences/night-mode";
import { DEFAULT_POMODORO_DURATIONS } from "@/lib/preferences/pomodoro-durations";
import { DEFAULT_PRODUCTIVITY_ALERTS } from "@/lib/preferences/productivity-alerts";

import { EvaTouch } from "@/components/eva/lazy";
import { ScifiForms } from "@/components/scifi/lazy";

import RootLayout, { metadata, viewport } from "./layout";
import { PreferencesAlert } from "./preferences-alert";

vi.mock("next/font/google", () => ({
  Atkinson_Hyperlegible_Next: () => ({ variable: "font-sans-var" }),
  Atkinson_Hyperlegible_Mono: () => ({ variable: "font-mono-var" }),
}));
vi.mock("@/lib/cabine-v2/fonts", () => ({ DISPLAY_FONT_VARIABLES: "display-font-vars" }));
vi.mock("@/lib/preferences/current", () => ({ getCurrentPreferences: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
});

type HtmlProps = {
  lang: string;
  className: string;
  "data-accent": string;
  "data-identity": string;
  "data-accent-choice": string;
  children: ReactNode;
};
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
    attentionRepos: [],
    identity: "cockpit",
    accentChoice: "identity",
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

test("declara data-identity e data-accent-choice sem mudar data-accent nem o tema (CA7 da SPEC-63)", async () => {
  preferences({});
  const padrao = (await renderLayout()).html;
  expect(padrao.props["data-identity"]).toBe("cockpit");
  expect(padrao.props["data-accent-choice"]).toBe("identity");
  expect(padrao.props["data-accent"]).toBe("green");
  expect(padrao.props.className.split(" ")).toContain("dark");

  preferences({ theme: "light", accent: "blue", identity: "ambient", accentChoice: "blue" });
  const escolhido = (await renderLayout()).html;
  expect(escolhido.props["data-identity"]).toBe("ambient");
  expect(escolhido.props["data-accent-choice"]).toBe("blue");
  expect(escolhido.props["data-accent"]).toBe("blue");
  expect(escolhido.props.className.split(" ")).toContain("light");
});

test("som de toque só na Evangelion, ligado só com 'Visual e som' (#127, CA6)", async () => {
  const touch = async () => {
    const { html } = await renderLayout();
    const body = html.props.children as ReactElement<BodyProps>;
    return body.props.children.find(
      (child): child is ReactElement<{ sound: boolean }> =>
        isValidElement(child) && child.type === EvaTouch,
    );
  };
  preferences({});
  expect(await touch()).toBeUndefined();
  preferences({ identity: "eva" });
  expect((await touch())?.props.sound).toBe(true);
  preferences({
    identity: "eva",
    productivityAlerts: { ...DEFAULT_PRODUCTIVITY_ALERTS, alertMode: "visual" },
  });
  expect((await touch())?.props.sound).toBe(false);
});

test("as folhas de formulário da Sci-Fi só entram com ela ativa (#136)", async () => {
  const forms = async () => {
    const { html } = await renderLayout();
    const body = html.props.children as ReactElement<BodyProps>;
    return body.props.children.some((child) => isValidElement(child) && child.type === ScifiForms);
  };
  preferences({ identity: "eva" });
  expect(await forms()).toBe(false);
  preferences({ identity: "scifi" });
  expect(await forms()).toBe(true);
});

test("passa os campos inválidos ao alerta (CA8)", async () => {
  preferences({ invalid: ["theme"] });
  const { alert } = await renderLayout();

  expect(alert?.props.invalid).toEqual(["theme"]);
});

test("exporta viewport com viewport-fit=cover, theme-color e sem bloquear zoom (CA3)", () => {
  expect(viewport.width).toBe("device-width");
  expect(viewport.initialScale).toBe(1);
  expect(viewport.viewportFit).toBe("cover");
  expect(viewport.themeColor).toBe("#010101");
  expect(viewport.userScalable).not.toBe(false);
  expect(viewport.maximumScale).toBeUndefined();
});

test("exporta metadados e ícones de PWA/iOS no layout raiz (CA3)", () => {
  expect(metadata.applicationName).toBe("skopia");
  expect(metadata.appleWebApp).toEqual({
    capable: true,
    title: "skopia",
    statusBarStyle: "black-translucent",
  });
  expect(metadata.other).toEqual({
    "apple-mobile-web-app-capable": "yes",
  });
  expect(metadata.icons).toEqual({
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  });
});

test("o <html> declara as variáveis das fontes display do Cabine v2 (CA15 da SPEC-65)", async () => {
  preferences({});
  const { html } = await renderLayout();
  expect(html.props.className).toContain("display-font-vars");
});
