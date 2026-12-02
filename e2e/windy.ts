// Acesso dos testes ao Windy falso (e2e/fake-windy.ts), sem rede externa.

export const WINDY_PORT = 3103;
export const WINDY_EMBED_URL = `http://127.0.0.1:${WINDY_PORT}/embed.html`;

export type WindyState = {
  delayMs?: number | null;
  hang?: boolean;
};

export type WindyCall = {
  method: string;
  path: string;
  query: string;
  lat: string | null;
  lon: string | null;
  overlay: string | null;
};

async function control(path: string, init?: RequestInit) {
  const response = await fetch(`http://127.0.0.1:${WINDY_PORT}/__control/${path}`, init);
  if (!response.ok) throw new Error(`Windy falso: ${path} respondeu ${response.status}`);
  return response;
}

export async function setWindyState(state: WindyState) {
  await control("state", { method: "POST", body: JSON.stringify(state) });
}

export async function windyCalls(): Promise<WindyCall[]> {
  return (await control("calls")).json() as Promise<WindyCall[]>;
}

export async function resetWindy() {
  await control("reset", { method: "POST" });
}
