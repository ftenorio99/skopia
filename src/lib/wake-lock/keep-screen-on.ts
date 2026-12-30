// Escolha "Manter tela acesa" (#161): vale só neste aparelho, então fica no localStorage, fora do
// prefixo do cache de leitura, que o logout apaga (ADR 0010). Nenhuma função lança.
import { getLocalStorage } from "@/lib/runtime/cache";

export const KEEP_SCREEN_ON_KEY = "skopia:keep-screen-on";
const ON = "1";

const listeners = new Set<() => void>();

// Ausente ou com valor desconhecido, a opção vale desligada.
export function readKeepScreenOn(): boolean {
  try {
    return getLocalStorage()?.getItem(KEEP_SCREEN_ON_KEY) === ON;
  } catch {
    return false;
  }
}

/** `false` quando o navegador não deixou guardar a escolha. */
export function writeKeepScreenOn(enabled: boolean): boolean {
  const storage = getLocalStorage();
  if (!storage) return false;
  try {
    if (enabled) storage.setItem(KEEP_SCREEN_ON_KEY, ON);
    else storage.removeItem(KEEP_SCREEN_ON_KEY);
  } catch {
    return false;
  }
  for (const listener of listeners) listener();
  return true;
}

// O evento `storage` traz a mudança feita em outra aba do mesmo navegador.
export function subscribeKeepScreenOn(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function isWakeLockSupported(): boolean {
  return typeof navigator !== "undefined" && Boolean(navigator.wakeLock);
}
