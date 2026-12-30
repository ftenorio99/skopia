import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { notFound, redirect } from "next/navigation";
import { Component, type ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { authClient } from "@/lib/auth/client";

import type { SaveState } from "./actions";
import { SettingsForm, type SettingsFormProps } from "./settings-form";

const router = { replace: vi.fn(), refresh: vi.fn() };

// O resto de next/navigation é o real: o unstable_rethrow precisa reconhecer os erros dele.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => router,
}));
vi.mock("@/lib/auth/client", () => ({ authClient: { getSession: vi.fn() } }));

const getSession = vi.mocked(authClient.getSession);
type SessionResult = Awaited<ReturnType<typeof getSession>>;

const WITH_SESSION = { data: { user: {} }, error: null } as unknown as SessionResult;
const NO_SESSION = { data: null, error: null } as unknown as SessionResult;

beforeEach(() => {
  router.replace.mockReset();
  router.refresh.mockReset();
  getSession.mockReset();
  getSession.mockResolvedValue(WITH_SESSION);
});

afterEach(() => {
  cleanup();
});

const PANELS = [
  { id: "today", title: "Hoje", visible: true },
  { id: "agenda", title: "Agenda", visible: false },
  { id: "tasks", title: "Tarefas", visible: true },
  { id: "weather", title: "Clima", visible: true },
];

function renderForm(overrides: Partial<SettingsFormProps> = {}) {
  const action = vi.fn<SettingsFormProps["action"]>(async () => ({ status: "saved" }) as SaveState);
  render(
    <SettingsForm
      identity="cockpit"
      theme="light"
      accent="blue"
      panels={PANELS}
      initial="tasks"
      clocks={[]}
      weatherLocation={null}
      action={action}
      {...overrides}
    />,
  );
  return action;
}

function panelTitles() {
  return within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("span")?.textContent);
}

function lastFormData(action: ReturnType<typeof renderForm>) {
  const call = action.mock.calls.at(-1);
  if (!call) throw new Error("a action não foi chamada");
  return call[1];
}

test("mostra o tema, a cor e os painéis atuais", () => {
  renderForm();

  expect(screen.getByRole("radio", { name: "Claro" })).toHaveProperty("checked", true);
  expect(screen.getByRole("radio", { name: "Escuro" })).toHaveProperty("checked", false);
  expect(screen.getByRole("radio", { name: "Azul" })).toHaveProperty("checked", true);
  expect(
    ["Verde", "Azul", "Âmbar", "Violeta", "Ciano"].map((name) =>
      screen.getByRole("radio", { name }).getAttribute("value"),
    ),
  ).toEqual(["green", "blue", "amber", "violet", "cyan"]);
  expect(panelTitles()).toEqual(["Hoje", "Agenda", "Tarefas", "Clima"]);
  expect(screen.getByRole("checkbox", { name: "Agenda visível" })).toHaveProperty("checked", false);
  expect(screen.getByRole("radio", { name: "Tarefas inicial" })).toHaveProperty("checked", true);
});

test("a cor de ação tem seis opções, com Cor da identidade em primeiro (CA21)", () => {
  renderForm({ accent: "identity" });

  const accentGroup = screen.getByRole("group", { name: "Cor de ação" });
  expect(
    within(accentGroup)
      .getAllByRole("radio")
      .map((radio) => radio.getAttribute("value")),
  ).toEqual(["identity", "green", "blue", "amber", "violet", "cyan"]);
  expect(screen.getByRole("radio", { name: "Cor da identidade" })).toHaveProperty("checked", true);
  cleanup();

  renderForm({ accent: "green" });
  expect(screen.getByRole("radio", { name: "Verde" })).toHaveProperty("checked", true);
  expect(screen.getByRole("radio", { name: "Cor da identidade" })).toHaveProperty("checked", false);
});

test("a amostra de cada cor fica no escopo da identidade e do tema marcados (CA21)", () => {
  renderForm({ accent: "identity" });

  const swatch = screen.getByTestId("accent-swatch-identity");
  expect(swatch.getAttribute("data-identity")).toBe("cockpit");
  expect(swatch.getAttribute("data-accent-choice")).toBe("identity");
  expect(swatch.classList.contains("light")).toBe(true);
  expect(screen.getByTestId("accent-swatch-blue").getAttribute("data-accent-choice")).toBe("blue");

  fireEvent.click(screen.getByRole("radio", { name: "Ambient Intelligence" }));
  fireEvent.click(screen.getByRole("radio", { name: "Escuro" }));
  expect(swatch.getAttribute("data-identity")).toBe("ambient");
  expect(swatch.classList.contains("dark")).toBe(true);
});

test("o grupo Identidade visual vem primeiro, com seis opções, descrições e a resolvida marcada (CA18; CA6 da SPEC-101)", () => {
  renderForm({ identity: "ambient" });

  const groups = screen.getAllByRole("group");
  expect(groups[0].querySelector("legend")?.textContent).toBe("Identidade visual");
  const radios = within(groups[0]).getAllByRole("radio");
  expect(radios.map((radio) => radio.getAttribute("name"))).toEqual(Array(13).fill("identity"));
  expect(radios.map((radio) => radio.getAttribute("value"))).toEqual([
    "precision",
    "ambient",
    "cockpit",
    "relay",
    "station",
    "groove",
    "dock",
    "eva",
    "scifi",
    "cosmic",
    "glass",
    "neobrutal",
    "sketch",
  ]);
  const expected = [
    ["Precision Instrument", "Técnica e industrial"],
    ["Ambient Intelligence", "Contemplativa e imersiva"],
    ["Personal Cockpit", "Editorial e contemporânea"],
    ["Relay", "Hardware tátil"],
    ["Estação", "Escura, com sinal amarelo"],
    ["Groove", "Monocromo, com sinal vermelho"],
    ["Focus Dock", "Neutro e discreto"],
    ["Evangelion", "Console de comando"],
    ["Sci-Fi", "Terminal de fósforo"],
    ["Cosmic", "Painel de HUD"],
    ["Glass", "Vidro translúcido"],
    ["Neobrutal", "Contorno grosso e cor chapada"],
    ["Caderno", "Papel e traço à mão"],
  ];
  for (const [name, description] of expected) {
    const radio = screen.getByRole("radio", { name });
    const describedBy = radio.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toBe(description);
  }
  expect(screen.getByRole("radio", { name: "Ambient Intelligence" })).toHaveProperty(
    "checked",
    true,
  );
  expect(screen.getByRole("radio", { name: "Personal Cockpit" })).toHaveProperty("checked", false);
});

test("as miniaturas são decorativas e seguem o tema e a cor do formulário, sem salvar (CA19)", () => {
  const action = renderForm({ theme: "dark", accent: "identity" });

  const thumbnails = screen.getAllByTestId("identity-thumbnail");
  expect(thumbnails.map((thumb) => thumb.getAttribute("data-identity"))).toEqual([
    "precision",
    "ambient",
    "cockpit",
    "relay",
    "station",
    "groove",
    "dock",
    "eva",
    "scifi",
    "cosmic",
    "glass",
    "neobrutal",
    // No escuro, a miniatura é a do Quadro de escola.
    "sketch-board",
  ]);
  for (const thumb of thumbnails) {
    expect(thumb.getAttribute("aria-hidden")).toBe("true");
    expect(thumb.classList.contains("dark")).toBe(true);
    expect(thumb.getAttribute("data-accent-choice")).toBe("identity");
    expect(thumb.textContent).toContain("10:46");
  }

  fireEvent.click(screen.getByRole("radio", { name: "Claro" }));
  fireEvent.click(screen.getByRole("radio", { name: "Azul" }));
  for (const thumb of screen.getAllByTestId("identity-thumbnail")) {
    expect(thumb.classList.contains("light")).toBe(true);
    expect(thumb.classList.contains("dark")).toBe(false);
    expect(thumb.getAttribute("data-accent-choice")).toBe("blue");
  }
  expect(action).not.toHaveBeenCalled();
});

const themeRadios = () =>
  within(screen.getByRole("group", { name: "Tema" }))
    .getAllByRole<HTMLInputElement>("radio")
    .map((radio) => `${radio.closest("label")!.textContent}${radio.checked ? " *" : ""}`);

test("com o Caderno marcado, o Tema oferece os três papéis, e a miniatura acompanha (CA12 da #164)", async () => {
  const action = renderForm({ identity: "cockpit", theme: "dark" });
  const card = () => screen.getByRole<HTMLInputElement>("radio", { name: "Caderno" });
  const thumbnail = () => {
    const thumb = screen
      .getByTestId("identity-option-sketch")
      .querySelector("[data-testid=identity-thumbnail]")!;
    return `${thumb.getAttribute("data-identity")} ${thumb.classList.contains("dark") ? "dark" : "light"}`;
  };
  expect(themeRadios()).toEqual(["Escuro *", "Claro"]);

  // Quem chega com o tema escuro cai no Quadro de escola.
  fireEvent.click(card());
  expect(themeRadios()).toEqual(["Branco", "Grafite", "Quadro de escola *"]);
  for (const [paper, look] of [
    ["Grafite", "sketch dark"],
    ["Branco", "sketch light"],
    ["Quadro de escola", "sketch-board dark"],
  ]) {
    fireEvent.click(screen.getByRole("radio", { name: paper }));
    expect(card().checked, paper).toBe(true);
    expect(thumbnail(), paper).toBe(look);
  }
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(action).toHaveBeenCalled());
  expect(lastFormData(action).get("identity")).toBe("sketch-board");
  expect(lastFormData(action).get("theme")).toBe("dark");
});

test.each([
  ["Quadro de escola", ["Escuro *", "Claro"]],
  ["Grafite", ["Escuro *", "Claro"]],
  ["Branco", ["Escuro", "Claro *"]],
])("sair do Caderno no papel %s mantém o tema equivalente (CA12 da #164)", (paper, expected) => {
  renderForm({ identity: "sketch", theme: "light" });
  fireEvent.click(screen.getByRole("radio", { name: paper }));
  fireEvent.click(screen.getByRole("radio", { name: "Personal Cockpit" }));
  expect(themeRadios()).toEqual(expected);
});

test("o código do quadro com o tema claro é o Branco (CA12 da #164)", () => {
  renderForm({ identity: "sketch-board", theme: "light" });
  expect(screen.getByRole("radio", { name: "Caderno" })).toHaveProperty("checked", true);
  expect(themeRadios()).toEqual(["Branco *", "Grafite", "Quadro de escola"]);
});

test("a opção marcada tem borda de 2 px no acento e a marca de verificação (CA20)", () => {
  renderForm({ identity: "precision" });

  const selected = screen.getByTestId("identity-option-precision");
  const other = screen.getByTestId("identity-option-cockpit");
  expect(selected.className).toContain("border-2");
  expect(selected.className).toContain("border-v2-accent");
  expect(selected.querySelector("[data-testid=identity-check] svg")).not.toBeNull();
  expect(other.className).not.toContain("border-2");
  expect(other.querySelector("[data-testid=identity-check] svg")).toBeNull();
});

test("Subir e Descer trocam a posição, e ficam desabilitados nas pontas (CA13)", () => {
  renderForm();

  expect(screen.getByRole("button", { name: "Subir Hoje" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "Descer Clima" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "Descer Hoje" })).toHaveProperty("disabled", false);

  fireEvent.click(screen.getByRole("button", { name: "Subir Tarefas" }));
  expect(panelTitles()).toEqual(["Hoje", "Tarefas", "Agenda", "Clima"]);

  fireEvent.click(screen.getByRole("button", { name: "Descer Hoje" }));
  expect(panelTitles()).toEqual(["Tarefas", "Hoje", "Agenda", "Clima"]);
  expect(screen.getByRole("button", { name: "Subir Tarefas" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "Descer Clima" })).toHaveProperty("disabled", true);
});

test("Salvar envia identidade, tema, cor, ordem, ocultos e inicial do que está na tela", async () => {
  const action = renderForm();

  fireEvent.click(screen.getByRole("radio", { name: "Precision Instrument" }));
  fireEvent.click(screen.getByRole("radio", { name: "Escuro" }));
  fireEvent.click(screen.getByRole("radio", { name: "Ciano" }));
  fireEvent.click(screen.getByRole("button", { name: "Subir Tarefas" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Agenda visível" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Hoje visível" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });

  expect(action).toHaveBeenCalledOnce();
  const data = lastFormData(action);
  expect(data.get("identity")).toBe("precision");
  expect(data.get("theme")).toBe("dark");
  expect(data.get("accent")).toBe("cyan");
  expect(data.getAll("order")).toEqual(["today", "tasks", "agenda", "weather"]);
  expect(data.getAll("hidden")).toEqual(["today"]);
  expect(data.get("initial")).toBe("tasks");
  expect(await screen.findByRole("status")).toHaveProperty("textContent", "Preferências salvas.");
  // O formulário continua com o que foi escolhido.
  expect(screen.getByRole("radio", { name: "Ciano" })).toHaveProperty("checked", true);
});

test("durante o envio, o botão mostra Salvando… desabilitado e não envia de novo (CA14)", async () => {
  let finish: (state: SaveState) => void = () => {};
  const action = renderForm({
    action: vi.fn(() => new Promise<SaveState>((resolve) => (finish = resolve))),
  });

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });
  const button = screen.getByRole("button", { name: "Salvando…" });
  expect(button).toHaveProperty("disabled", true);
  await act(async () => {
    fireEvent.submit(button.closest("form") as HTMLFormElement);
  });
  expect(action).not.toHaveBeenCalled();

  await act(async () => finish({ status: "saved" }));
  expect(screen.getByRole("button", { name: "Salvar" })).toHaveProperty("disabled", false);
});

test("com erro, mostra a mensagem como texto, sem interpretar HTML (CA11)", async () => {
  renderForm({
    action: vi.fn(async () => ({
      status: "error" as const,
      message: "Não foi possível salvar: <b>motivo</b>.",
    })),
  });

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("Não foi possível salvar: <b>motivo</b>.");
  expect(alert.querySelector("b")).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
});

test("permite adicionar até 4 relógios, remover item e enviar clockTimeZone e clockLabel (CA7)", async () => {
  const action = renderForm({
    clocks: [{ timeZone: "America/New_York", label: "Nova York" }],
  });

  const clocksGroup = screen.getByRole("group", { name: "Relógios (outros fusos)" });
  const addButton = within(clocksGroup).getByRole("button", { name: "Adicionar relógio" });
  expect(addButton).toHaveProperty("disabled", false);

  fireEvent.click(addButton);
  fireEvent.click(addButton);
  fireEvent.click(addButton);
  expect(addButton).toHaveProperty("disabled", true);
  expect(within(clocksGroup).getAllByLabelText("Fuso horário")).toHaveLength(4);

  const tzInputs = within(clocksGroup).getAllByLabelText("Fuso horário") as HTMLInputElement[];
  const labelInputs = within(clocksGroup).getAllByLabelText(
    "Rótulo (opcional)",
  ) as HTMLInputElement[];
  fireEvent.change(tzInputs[1], { target: { value: "Europe/London" } });
  fireEvent.change(labelInputs[1], { target: { value: "" } });
  fireEvent.change(tzInputs[2], { target: { value: "Asia/Tokyo" } });
  fireEvent.change(labelInputs[2], { target: { value: "Tóquio" } });

  // Remove o 4º item (vazio) e reabilita o botão de adicionar.
  fireEvent.click(within(clocksGroup).getByRole("button", { name: "Remover relógio 4" }));
  expect(addButton).toHaveProperty("disabled", false);
  expect(within(clocksGroup).getAllByLabelText("Fuso horário")).toHaveLength(3);

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });

  const data = lastFormData(action);
  expect(data.getAll("clockTimeZone")).toEqual(["America/New_York", "Europe/London", "Asia/Tokyo"]);
  expect(data.getAll("clockLabel")).toEqual(["Nova York", "", "Tóquio"]);
});

test("exibe os quatro campos de Local do clima e envia seus valores (CA18)", async () => {
  const action = renderForm({
    weatherLocation: {
      name: "Brasília",
      latitude: -15.79,
      longitude: -47.88,
      timeZone: "America/Sao_Paulo",
    },
  });

  const group = screen.getByRole("group", { name: "Local do clima" });
  expect((within(group).getByLabelText("Nome do local") as HTMLInputElement).value).toBe(
    "Brasília",
  );
  expect((within(group).getByLabelText("Latitude") as HTMLInputElement).value).toBe("-15.79");
  expect((within(group).getByLabelText("Longitude") as HTMLInputElement).value).toBe("-47.88");
  expect((within(group).getByLabelText("Fuso horário") as HTMLInputElement).value).toBe(
    "America/Sao_Paulo",
  );
  expect(screen.getByRole("checkbox", { name: "Clima visível" })).toBeTruthy();

  await act(async () => {
    fireEvent.submit(screen.getByRole("button", { name: "Salvar" }).closest("form")!);
  });
  const data = lastFormData(action);
  expect(data.get("weatherName")).toBe("Brasília");
  expect(data.get("weatherLatitude")).toBe("-15.79");
  expect(data.get("weatherLongitude")).toBe("-47.88");
  expect(data.get("weatherTimeZone")).toBe("America/Sao_Paulo");
});

test("exibe e envia o Modo noturno (CA15)", async () => {
  const action = renderForm({
    nightMode: { enabled: true, start: "22:30", end: "06:30" },
  });

  const group = screen.getByRole("group", { name: "Modo noturno" });
  const enabled = within(group).getByRole("checkbox", { name: "Ativar modo noturno" });
  expect(enabled).toHaveProperty("checked", true);
  expect((within(group).getByLabelText("Início") as HTMLInputElement).value).toBe("22:30");
  expect((within(group).getByLabelText("Fim") as HTMLInputElement).value).toBe("06:30");

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });

  const data = lastFormData(action);
  expect(data.get("nightEnabled")).toBe("on");
  expect(data.get("nightStart")).toBe("22:30");
  expect(data.get("nightEnd")).toBe("06:30");
});

test("o bloco Produtividade mostra as durações salvas e as envia (CA22)", async () => {
  const action = renderForm({ pomodoroDurations: { focus: 50, shortBreak: 10, longBreak: 30 } });

  const group = screen.getByRole("group", { name: "Produtividade" });
  const focus = within(group).getByLabelText("Foco") as HTMLInputElement;
  expect(focus.value).toBe("50");
  expect(focus.type).toBe("number");
  expect(focus.min).toBe("1");
  expect(focus.max).toBe("180");
  expect(focus.step).toBe("1");
  expect(focus.inputMode).toBe("numeric");
  expect((within(group).getByLabelText("Pausa curta") as HTMLInputElement).value).toBe("10");
  expect((within(group).getByLabelText("Pausa longa") as HTMLInputElement).value).toBe("30");
  expect(within(group).getByText("Uma duração nova vale a partir da próxima fase.")).toBeTruthy();

  fireEvent.change(focus, { target: { value: "45" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });

  const data = lastFormData(action);
  expect(data.get("pomodoroFocus")).toBe("45");
  expect(data.get("pomodoroShortBreak")).toBe("10");
  expect(data.get("pomodoroLongBreak")).toBe("30");
});

test("sem durações salvas, o bloco Produtividade mostra 25 / 5 / 15", () => {
  renderForm();
  const group = screen.getByRole("group", { name: "Produtividade" });
  expect((within(group).getByLabelText("Foco") as HTMLInputElement).value).toBe("25");
  expect((within(group).getByLabelText("Pausa curta") as HTMLInputElement).value).toBe("5");
  expect((within(group).getByLabelText("Pausa longa") as HTMLInputElement).value).toBe("15");
});

test("com o painel Produtividade no registro, ele pode ser ocultado e escolhido como inicial (CA11)", async () => {
  const action = renderForm({
    panels: [...PANELS, { id: "productivity", title: "Produtividade", visible: true }],
  });

  fireEvent.click(screen.getByRole("radio", { name: "Produtividade inicial" }));
  fireEvent.click(screen.getByRole("button", { name: "Subir Produtividade" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });
  let data = lastFormData(action);
  expect(data.getAll("order")).toEqual(["today", "agenda", "tasks", "productivity", "weather"]);
  expect(data.get("initial")).toBe("productivity");

  fireEvent.click(screen.getByRole("radio", { name: "Hoje inicial" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Produtividade visível" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });
  data = lastFormData(action);
  expect(data.getAll("hidden")).toEqual(["agenda", "productivity"]);
});

test("envia as preferências de alerta da produtividade, testa som e pede permissão de notificação (CA4)", async () => {
  const requestPermission = vi.fn(async () => "granted" as NotificationPermission);
  class FakeNotification {
    static permission: NotificationPermission = "default";
    static requestPermission = requestPermission;
  }
  vi.stubGlobal("Notification", FakeNotification);

  const action = renderForm({
    productivityAlerts: { alertMode: "visual-vibration", notifyOnComplete: true },
  });

  const group = screen.getByRole("group", { name: "Produtividade" });
  expect(
    (within(group).getByRole("radio", { name: "Visual e vibração" }) as HTMLInputElement).checked,
  ).toBe(true);
  expect(
    (within(group).getByRole("checkbox", { name: "Notificação do navegador" }) as HTMLInputElement)
      .checked,
  ).toBe(true);

  fireEvent.click(within(group).getByRole("button", { name: "Testar som" }));
  expect(action).not.toHaveBeenCalled();

  await act(async () => {
    fireEvent.click(within(group).getByRole("button", { name: "Permitir notificações" }));
  });
  expect(requestPermission).toHaveBeenCalledOnce();
  expect(within(group).getByText("Permissão: permitida")).toBeTruthy();

  fireEvent.click(within(group).getByRole("radio", { name: "Só visual" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });

  const data = lastFormData(action);
  expect(data.get("productivityAlertMode")).toBe("visual");
  expect(data.get("productivityNotify")).toBe("on");
  vi.unstubAllGlobals();
});

test("indica indisponibilidade de vibração e notificações sem bloquear o formulário (CA5)", () => {
  vi.stubGlobal("Notification", undefined);
  vi.stubGlobal("navigator", {});

  renderForm();
  const group = screen.getByRole("group", { name: "Produtividade" });
  expect(within(group).getByText("Vibração indisponível neste navegador.")).toBeTruthy();
  expect(within(group).getByText("Notificações indisponíveis neste navegador")).toBeTruthy();
  vi.unstubAllGlobals();
});

test("Central de Atenção: sem a lista do token, mostra o texto salvo e envia no modo texto (SPEC-85, SPEC-91)", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ error: "github_not_configured" }, { status: 503 })),
  );
  const action = renderForm({ attentionRepos: ["ftenorio99/skopia", "dono/app"] });

  const group = screen.getByRole("group", { name: "Central de Atenção" });
  expect(group.id).toBe("central-de-atencao");
  const field = (await within(group).findByLabelText(
    "Repositórios (um por linha, dono/nome)",
  )) as HTMLTextAreaElement;
  expect(field.value).toBe("ftenorio99/skopia\ndono/app");
  expect(field.getAttribute("aria-describedby")).toBe("attention-repos-help");
  expect(screen.getByText("Até 10. O token de leitura fica no servidor.")).toBeTruthy();

  fireEvent.change(field, { target: { value: "dono/novo" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });
  expect(lastFormData(action).get("attentionReposMode")).toBe("text");
  expect(lastFormData(action).get("attentionReposText")).toBe("dono/novo");
  // O texto digitado continua no campo depois do envio, também se o servidor recusar.
  expect(field.value).toBe("dono/novo");
  vi.unstubAllGlobals();
});

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

async function save() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });
}

function expectSaveFailed() {
  expect(screen.getByRole("alert").textContent).toBe(SAVE_FAILED);
  expect(screen.getByRole("button", { name: "Salvar" })).toHaveProperty("disabled", false);
  expect(screen.queryByRole("status")).toBeNull();
  expect(router.replace).not.toHaveBeenCalled();
}

test("com a action rejeitada e a sessão viva, mostra o erro e permite salvar de novo (CA5, CA9 da #114)", async () => {
  const action = vi.fn<SettingsFormProps["action"]>(async () => ({ status: "saved" }));
  action.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  renderForm({ action });
  fireEvent.click(screen.getByRole("radio", { name: "Escuro" }));

  await save();

  expectSaveFailed();
  expect(screen.getByRole("radio", { name: "Escuro" })).toHaveProperty("checked", true);
  expect(getSession).toHaveBeenCalledWith({ fetchOptions: { timeout: 5000 } });

  await save();

  expect(action).toHaveBeenCalledTimes(2);
  expect(lastFormData(action).get("theme")).toBe("dark");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Preferências salvas.");
});

test.each([
  ["rejeita (rede ou prazo)", () => Promise.reject(new DOMException("", "AbortError"))],
  ["devolve 429", async () => ({ data: null, error: { status: 429 } })],
  ["devolve 500", async () => ({ data: null, error: { status: 500 } })],
])(
  "quando a conferência da sessão %s, mostra o erro sem redirecionar (CA6 da #114)",
  async (_name, answer) => {
    getSession.mockImplementation(answer as never);
    renderForm({ action: vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))) });

    await save();

    expectSaveFailed();
  },
);

test.each([
  ["rejeita", () => Promise.reject(new Error("An unexpected response was received"))],
  ["resolve sem estado", async () => undefined],
])(
  "sem sessão, quando a action %s, vai a /login sem alerta (CA7, CA8 da #114)",
  async (_name, answer) => {
    getSession.mockResolvedValue(NO_SESSION);
    renderForm({ action: vi.fn(answer as unknown as SettingsFormProps["action"]) });

    await save();

    expect(router.replace).toHaveBeenCalledWith("/login");
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

test("com a action sem estado e a sessão viva, mostra o erro (CA8 da #114)", async () => {
  renderForm({
    action: vi.fn((async () => undefined) as unknown as SettingsFormProps["action"]),
  });

  await save();

  expectSaveFailed();
});

test("o erro devolvido pela action não confere a sessão (CA13 da #114)", async () => {
  renderForm({ action: vi.fn(async () => ({ status: "error" as const, message: "motivo" })) });

  await save();

  expect(screen.getByRole("alert").textContent).toBe("motivo");
  expect(getSession).not.toHaveBeenCalled();
});

class Boundary extends Component<
  { children: ReactNode; onError: (error: unknown) => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

test.each([
  ["redirect", () => redirect("/login")],
  ["notFound", () => notFound()],
])("relança o %s da action, sem alerta nem conferência (CA10 da #114)", async (_name, navigate) => {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const onError = vi.fn();
  let thrown: unknown;
  render(
    <Boundary onError={onError}>
      <SettingsForm
        identity="cockpit"
        theme="light"
        accent="blue"
        panels={PANELS}
        initial="tasks"
        clocks={[]}
        weatherLocation={null}
        action={async () => {
          try {
            return navigate();
          } catch (error) {
            thrown = error;
            throw error;
          }
        }}
      />
    </Boundary>,
  );

  await save();

  expect(onError).toHaveBeenCalledWith(thrown);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(getSession).not.toHaveBeenCalled();
  consoleError.mockRestore();
});
