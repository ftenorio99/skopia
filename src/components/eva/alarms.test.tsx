import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdentityProvider } from "@/components/cabine-v2/identity-context";
import { worstState } from "@/components/cabine-v2/panel-source-state";
import { playSfx } from "@/components/evangelion/sfx";
import type { AgendaEvent } from "@/lib/agenda/types";
import { claimAlertEmission } from "@/lib/productivity/alert-dedupe";

import { COMPLETION_STROBE_MS, EvaCompletionAlarm } from "./completion-alarm";
import { EvaEventAlarm } from "./event-alarm";

vi.mock("@/components/evangelion/sfx", () => ({ playSfx: vi.fn(async () => true) }));
vi.mock("@/lib/productivity/alert-dedupe", () => ({
  claimAlertEmission: vi.fn(async () => true),
}));

const START = new Date("2026-01-15T10:45:00-03:00");
const EVENT: AgendaEvent = {
  id: "e1",
  title: "Reunião",
  allDay: false,
  startDate: "2026-01-15",
  endDate: "2026-01-15",
  startTime: "10:45",
  endTime: "11:30",
} as AgendaEvent;

function withIdentity(children: ReactNode, alertSound = false) {
  return (
    <IdentityProvider identity="eva" theme="dark" alertSound={alertSound} userId="u1">
      {children}
    </IdentityProvider>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("compromisso começando (CA7, CA17 da SPEC-122)", () => {
  const alarm = (now: Date, sound = false) =>
    withIdentity(<EvaEventAlarm events={[EVENT]} now={now} />, sound);

  it("acende no minuto do início e apaga em 15 s", () => {
    render(alarm(START));
    expect(screen.getByRole("alert").getAttribute("aria-label")).toBe("COMPROMISSO: Reunião");
    act(() => vi.advanceTimersByTime(14_900));
    expect(screen.queryByRole("alert")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("não acende antes do início nem ao abrir a tela depois dos 15 s", () => {
    const { rerender } = render(alarm(new Date("2026-01-15T10:44:59-03:00")));
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(alarm(new Date("2026-01-15T10:45:20-03:00")));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("toca só com 'Visual e som', uma vez", async () => {
    const { rerender } = render(alarm(START));
    await act(async () => {});
    expect(playSfx).not.toHaveBeenCalled();
    rerender(alarm(START, true));
    await act(async () => {});
    rerender(alarm(new Date(START.getTime() + 5000), true));
    await act(async () => {});
    expect(claimAlertEmission).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledExactlyOnceWith("alert");
  });
});

describe("conclusão do pomodoro e do timer (CA7, CA17, CA18 da SPEC-122)", () => {
  it("pisca por 30 s e depois fica acesa", () => {
    render(<EvaCompletionAlarm kinds={["pomodoro"]} sound={false} onDismiss={() => {}} />);
    const dialog = screen.getByRole("alertdialog", { hidden: true });
    expect(screen.getByRole("heading", { name: "CONCLUÍDO", hidden: true })).toBeTruthy();
    expect(dialog.textContent).toContain("Pomodoro concluído");
    const wall = () => dialog.querySelector("[data-pulse]")?.getAttribute("data-pulse");
    expect(wall()).toBe("strobe");
    act(() => vi.advanceTimersByTime(COMPLETION_STROBE_MS));
    expect(wall()).toBe("steady");
    expect(screen.queryByRole("alertdialog", { hidden: true })).not.toBeNull();
  });

  it.each([true, false])("Reconhecer dispensa o aviso (som: %s)", (sound) => {
    const onDismiss = vi.fn();
    render(<EvaCompletionAlarm kinds={["timer"]} sound={sound} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Reconhecer", hidden: true }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledTimes(sound ? 1 : 0);
  });

  it("Abrir dispensa o aviso e leva ao painel", () => {
    const onDismiss = vi.fn();
    const onOpenPanel = vi.fn();
    render(
      <EvaCompletionAlarm
        kinds={["timer"]}
        sound={false}
        onDismiss={onDismiss}
        onOpenPanel={onOpenPanel}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir", hidden: true }));
    expect(onDismiss).toHaveBeenCalled();
    expect(onOpenPanel).toHaveBeenCalledTimes(1);
  });
});

it("a placa do cabeçalho mostra o pior estado entre as fontes do painel", () => {
  expect(worstState(["ready", "stale"])).toBe("stale");
  expect(worstState(["stale", "error", "unauthorized"])).toBe("unauthorized");
  expect(worstState(["ready", "ready"])).toBe("ready");
});
