// Leitura e ações de `/api/productivity` no navegador (SPEC-37). A resposta guarda a diferença
// entre o relógio do servidor e o do aparelho, medida quando ela chegou.
import { HttpError, UnauthorizedError } from "@/lib/runtime/fetch-json";

import type { ProductivityAction, ProductivityResponse, ProductivitySnapshot } from "./types";
import { clockOffset } from "./view";

export class ProductivityResponseError extends Error {
  constructor() {
    super("Resposta inesperada de /api/productivity");
    this.name = "ProductivityResponseError";
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCountdown(value: unknown): boolean {
  return (
    isObject(value) && typeof value.status === "string" && typeof value.durationMs === "number"
  );
}

function isProductivityResponse(value: unknown): value is ProductivityResponse {
  return (
    isObject(value) &&
    isCountdown(value.pomodoro) &&
    isCountdown(value.timer) &&
    isObject(value.durations) &&
    typeof value.serverNow === "string"
  );
}

async function toSnapshot(response: Response): Promise<ProductivitySnapshot> {
  const receivedAt = Date.now();
  if (response.status === 401 || response.status === 403) throw new UnauthorizedError();
  if (!response.ok) throw new HttpError(response.status);
  const body: unknown = await response.json().catch(() => null);
  if (!isProductivityResponse(body)) throw new ProductivityResponseError();
  return { ...body, clockOffsetMs: clockOffset(body.serverNow, receivedAt) };
}

export async function fetchProductivity(signal: AbortSignal): Promise<ProductivitySnapshot> {
  return toSnapshot(await fetch("/api/productivity", { signal, cache: "no-store" }));
}

// Lança em qualquer falha: a tela continua no último estado do servidor.
export async function postProductivityAction(
  action: ProductivityAction,
): Promise<ProductivitySnapshot> {
  const response = await fetch("/api/productivity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
    cache: "no-store",
  });
  return toSnapshot(response);
}
