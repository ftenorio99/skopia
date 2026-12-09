// Cálculos de exibição do pomodoro e do timer (SPEC-37). Puros: o relógio entra como
// parâmetro, já corrigido para o do servidor.
import type { CountdownView } from "./types";

// Segundos inteiros que faltam, arredondados para cima e nunca negativos.
export function remainingSeconds(endsAtMs: number, serverNowMs: number): number {
  return Math.max(0, Math.ceil((endsAtMs - serverNowMs) / 1000));
}

// `MM:SS` com dois dígitos cada; acima de 99 minutos, os minutos crescem (`180:00`).
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

// Segundos mostrados por uma contagem parada (idle, paused ou completed).
export function stoppedSeconds(view: CountdownView): number {
  if (view.status === "paused") return Math.ceil((view.remainingMs ?? 0) / 1000);
  if (view.status === "completed") return 0;
  return Math.ceil(view.durationMs / 1000);
}

export function sessionsLabel(count: number): string {
  return count === 1 ? "1 sessão" : `${count} sessões`;
}

// Marcadores preenchidos (de 4): com o contador múltiplo de 4 e maior que 0, os quatro.
export function filledMarkers(count: number): number {
  if (count <= 0) return 0;
  return count % 4 === 0 ? 4 : count % 4;
}

// Diferença entre o relógio do servidor e o do aparelho, medida quando a resposta chegou.
export function clockOffset(serverNow: string, receivedAtMs: number): number {
  const server = Date.parse(serverNow);
  return Number.isFinite(server) ? server - receivedAtMs : 0;
}

export function endsAtMs(view: CountdownView): number | null {
  if (view.status !== "running" || view.endsAt === null) return null;
  const value = Date.parse(view.endsAt);
  return Number.isFinite(value) ? value : null;
}

// Fração que falta da contagem (SPEC-68), de 0 a 1, a partir dos segundos que o contador
// exibe: o anel e o número nunca discordam. Duração zero ou inválida vale 0.
export function remainingFraction(seconds: number, durationMs: number): number {
  const total = durationMs / 1000;
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(seconds)) return 0;
  return Math.min(1, Math.max(0, seconds / total));
}
