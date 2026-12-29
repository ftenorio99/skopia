// Canais de alerta da produtividade no navegador (SPEC-38): som via Web Audio API, vibração
// via navigator.vibrate e notificação direta via Notification. Degradam silenciosamente.
import type { ProductivityAlertsConfig } from "@/lib/preferences/productivity-alerts";

import type { TimerKind } from "./types";

export type AudioStatus = "ready" | "needs-gesture" | "unavailable";
export type NotificationStatus = "granted" | "denied" | "default" | "unavailable";

type AudioContextConstructor = new () => AudioContext;

let sharedAudioContext: AudioContext | null = null;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (sharedAudioContext && sharedAudioContext.state !== "closed") {
    return sharedAudioContext;
  }
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  try {
    sharedAudioContext = new Ctor();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

export function resetAudioContextForTests(): void {
  sharedAudioContext = null;
}

export function getAudioStatus(): AudioStatus {
  if (!getAudioContextConstructor()) return "unavailable";
  if (sharedAudioContext?.state === "running") return "ready";
  return "needs-gesture";
}

export async function unlockAudio(): Promise<AudioStatus> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return "unavailable";
  if (ctx.state === "running") return "ready";
  try {
    await ctx.resume();
    return (ctx.state as AudioContextState) === "running" ? "ready" : "needs-gesture";
  } catch {
    return "needs-gesture";
  }
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffsetSec;
  osc.type = "sine";
  osc.frequency.setValueAtTime(frequency, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec);
}

// O contexto de áudio compartilhado, se já puder tocar; `null` sem suporte ou antes do primeiro
// toque. Usado também pelos sinais da identidade Evangelion (SPEC-122).
export async function getRunningAudioContext(): Promise<AudioContext | null> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return null;
  try {
    if (ctx.state === "suspended") await ctx.resume();
  } catch {
    return null;
  }
  return ctx.state === "running" ? ctx : null;
}

// Chime suave de dois tons sem arquivo de áudio externo.
export async function playAlertChime(): Promise<boolean> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    if (ctx.state !== "running") return false;
    scheduleTone(ctx, 523.25, 0, 0.22);
    scheduleTone(ctx, 659.25, 0.18, 0.3);
    return true;
  } catch {
    return false;
  }
}

export function isVibrationSupported(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export function triggerVibration(): boolean {
  if (!isVibrationSupported()) return false;
  try {
    return Boolean(navigator.vibrate([200, 100, 200]));
  } catch {
    return false;
  }
}

export function getNotificationStatus(): NotificationStatus {
  if (typeof window === "undefined" || typeof window.Notification !== "function") {
    return "unavailable";
  }
  return window.Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationStatus> {
  if (typeof window === "undefined" || typeof window.Notification !== "function") {
    return "unavailable";
  }
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return window.Notification.permission;
  }
}

const NOTIFICATION_COPY: Record<TimerKind, { title: string; body: string }> = {
  pomodoro: {
    title: "Pomodoro concluído",
    body: "A contagem do pomodoro terminou.",
  },
  timer: {
    title: "Timer concluído",
    body: "A contagem do timer terminou.",
  },
};

export function triggerBrowserNotification(kind: TimerKind, eventId: string): boolean {
  if (getNotificationStatus() !== "granted") return false;
  try {
    const copy = NOTIFICATION_COPY[kind];
    new Notification(copy.title, {
      body: copy.body,
      tag: `skopia-${eventId}`,
    });
    return true;
  } catch {
    return false;
  }
}

export async function dispatchCompletionAlerts({
  kind,
  eventId,
  preferences,
  playSound = playAlertChime,
}: {
  kind: TimerKind;
  eventId: string;
  preferences: ProductivityAlertsConfig;
  // Som da conclusão; a identidade Evangelion passa o próprio sinal (SPEC-122).
  playSound?: () => Promise<boolean>;
}): Promise<void> {
  if (preferences.alertMode === "visual-sound") {
    await playSound();
  } else if (preferences.alertMode === "visual-vibration") {
    triggerVibration();
  }

  if (preferences.notifyOnComplete) {
    triggerBrowserNotification(kind, eventId);
  }
}
