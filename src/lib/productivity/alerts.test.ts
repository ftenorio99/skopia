import { afterEach, describe, expect, it, vi } from "vitest";

import {
  dispatchCompletionAlerts,
  getAudioStatus,
  getNotificationStatus,
  isVibrationSupported,
  resetAudioContextForTests,
  unlockAudio,
} from "./alerts";

afterEach(() => {
  resetAudioContextForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubAudioContext(initialState: "running" | "suspended" = "suspended") {
  let state = initialState;
  const oscStart = vi.fn();
  const oscStop = vi.fn();
  const oscConnect = vi.fn();
  const gainConnect = vi.fn();
  const resume = vi.fn(async () => {
    state = "running";
  });

  class FakeAudioContext {
    currentTime = 0;
    destination = {};
    get state() {
      return state;
    }
    resume = resume;
    createOscillator() {
      return {
        type: "sine",
        frequency: { setValueAtTime: vi.fn() },
        connect: oscConnect,
        start: oscStart,
        stop: oscStop,
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: gainConnect,
      };
    }
  }

  vi.stubGlobal("AudioContext", FakeAudioContext);
  return { resume, oscStart, oscStop };
}

describe("alerts (CA8, CA10)", () => {
  it("desbloqueia AudioContext e toca o chime em visual-sound", async () => {
    const { resume, oscStart } = stubAudioContext("suspended");
    expect(getAudioStatus()).toBe("needs-gesture");
    expect(await unlockAudio()).toBe("ready");
    expect(resume).toHaveBeenCalledOnce();

    await dispatchCompletionAlerts({
      kind: "pomodoro",
      eventId: "u1:pomodoro:2026-12-01T22:30:00.000Z",
      preferences: { alertMode: "visual-sound", notifyOnComplete: false },
    });
    expect(oscStart).toHaveBeenCalledTimes(2);
  });

  it("chama navigator.vibrate em visual-vibration quando suportado", async () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });
    expect(isVibrationSupported()).toBe(true);

    await dispatchCompletionAlerts({
      kind: "timer",
      eventId: "u1:timer:2026-12-01T22:30:00.000Z",
      preferences: { alertMode: "visual-vibration", notifyOnComplete: false },
    });
    expect(vibrate).toHaveBeenCalledWith([200, 100, 200]);
  });

  it("cria Notification com tag distinta para pomodoro e timer quando permitida", async () => {
    const calls: { title: string; options: NotificationOptions }[] = [];
    class FakeNotification {
      static permission: NotificationPermission = "granted";
      static requestPermission = vi.fn(async () => "granted" as NotificationPermission);
      constructor(title: string, options: NotificationOptions) {
        calls.push({ title, options });
      }
    }
    vi.stubGlobal("Notification", FakeNotification);
    expect(getNotificationStatus()).toBe("granted");

    await dispatchCompletionAlerts({
      kind: "pomodoro",
      eventId: "u1:pomodoro:2026-12-01T22:30:00.000Z",
      preferences: { alertMode: "visual", notifyOnComplete: true },
    });
    await dispatchCompletionAlerts({
      kind: "timer",
      eventId: "u1:timer:2026-12-01T22:30:00.000Z",
      preferences: { alertMode: "visual", notifyOnComplete: true },
    });

    expect(calls).toEqual([
      {
        title: "Pomodoro concluído",
        options: {
          body: "A contagem do pomodoro terminou.",
          tag: "skopia-u1:pomodoro:2026-12-01T22:30:00.000Z",
        },
      },
      {
        title: "Timer concluído",
        options: {
          body: "A contagem do timer terminou.",
          tag: "skopia-u1:timer:2026-12-01T22:30:00.000Z",
        },
      },
    ]);
  });

  it("degrada silenciosamente quando AudioContext, vibrate e Notification estão ausentes ou falham", async () => {
    vi.stubGlobal("AudioContext", undefined);
    vi.stubGlobal("webkitAudioContext", undefined);
    vi.stubGlobal("Notification", undefined);
    vi.stubGlobal("navigator", {});

    expect(getAudioStatus()).toBe("unavailable");
    expect(isVibrationSupported()).toBe(false);
    expect(getNotificationStatus()).toBe("unavailable");

    await expect(
      dispatchCompletionAlerts({
        kind: "pomodoro",
        eventId: "u1:pomodoro:2026-12-01T22:30:00.000Z",
        preferences: { alertMode: "visual-sound", notifyOnComplete: true },
      }),
    ).resolves.toBeUndefined();
    await expect(
      dispatchCompletionAlerts({
        kind: "timer",
        eventId: "u1:timer:2026-12-01T22:30:00.000Z",
        preferences: { alertMode: "visual-vibration", notifyOnComplete: true },
      }),
    ).resolves.toBeUndefined();
  });
});
