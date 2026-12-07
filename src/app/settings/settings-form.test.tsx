import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import type { SaveState } from "./actions";
import { SettingsForm, type SettingsFormProps } from "./settings-form";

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

test("mostra só as cinco cores, sem Cor da identidade, com Verde marcado no padrão (CA5 da SPEC-63)", () => {
  renderForm({ accent: "green" });

  expect(screen.getAllByRole("radio", { name: /^(Verde|Azul|Âmbar|Violeta|Ciano)$/ })).toHaveLength(
    5,
  );
  expect(screen.queryByRole("radio", { name: /identidade/i })).toBeNull();
  expect(screen.getByRole("radio", { name: "Verde" })).toHaveProperty("checked", true);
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

test("Salvar envia tema, cor, ordem, ocultos e inicial do que está na tela", async () => {
  const action = renderForm();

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
