"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { GHOST_LINK_CLASS } from "@/app/ghost-link";
import { usePanelScope } from "@/components/runtime/panel-scope";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import {
  DEFAULT_WINDY_EMBED_URL,
  buildWindyEmbedUrl,
  buildWindyExternalUrl,
} from "@/lib/windy/config";

export const WINDY_LOAD_TIMEOUT_MS = 15_000;
export const WINDY_IFRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox";

const PANEL_SECTION_CLASS =
  "relative flex h-full flex-col overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]";

function UnconfiguredWindyPanel() {
  return (
    <section
      aria-label="Mapa Windy"
      className={`${PANEL_SECTION_CLASS} items-center justify-center gap-3`}
    >
      <h2 className="sr-only">Mapa Windy</h2>
      <p className="text-center text-sm text-muted-foreground">Local do clima não configurado.</p>
      <Link href="/settings" className={GHOST_LINK_CLASS}>
        Configurar
      </Link>
    </section>
  );
}

type WindyMapPanelProps = {
  location: WeatherLocation | null;
  embedBaseUrl?: string;
  // Permite sobrepor em testes unitários; no app vem do PanelScope.
  nightModeActive?: boolean;
};

// Painel Mapa Windy (F9 / SPEC-41): exibe o iframe oficial do Windy apenas quando o painel
// está ativo, fora do modo noturno e com a aba visível.
export function WindyMapPanel({
  location,
  embedBaseUrl = DEFAULT_WINDY_EMBED_URL,
  nightModeActive,
}: WindyMapPanelProps) {
  const scope = usePanelScope();
  const isPanelActive = scope ? scope.current : true;
  const isNightMode = nightModeActive ?? scope?.nightModeActive ?? false;

  const [isPageVisible, setIsPageVisible] = useState(() =>
    typeof document === "undefined" ? true : document.visibilityState === "visible",
  );
  const [attempt, setAttempt] = useState(1);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [timedOutKey, setTimedOutKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => {
      setIsPageVisible(document.visibilityState === "visible");
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const embedUrl = location ? buildWindyEmbedUrl(embedBaseUrl, location) : null;
  const externalUrl = location ? buildWindyExternalUrl(location) : null;
  const shouldMountIframe = embedUrl !== null && isPanelActive && !isNightMode && isPageVisible;
  const mountKey = shouldMountIframe ? `${embedUrl}::${attempt}` : null;

  const mountKeyRef = useRef<string | null>(mountKey);
  useEffect(() => {
    mountKeyRef.current = mountKey;
  }, [mountKey]);

  useEffect(() => {
    if (!mountKey) return;
    const timer = window.setTimeout(() => {
      if (mountKeyRef.current === mountKey) {
        setTimedOutKey(mountKey);
      }
    }, WINDY_LOAD_TIMEOUT_MS);
    timerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (timerRef.current === timer) {
        timerRef.current = null;
      }
    };
  }, [mountKey]);

  if (!location || !embedUrl || !externalUrl) {
    return <UnconfiguredWindyPanel />;
  }

  const isLoaded = mountKey !== null && loadedKey === mountKey;
  const isTimedOut = !isLoaded && mountKey !== null && timedOutKey === mountKey;

  function handleRetry() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setAttempt((current) => current + 1);
  }

  function handleIframeLoad(eventMountKey: string) {
    if (eventMountKey !== mountKeyRef.current) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setLoadedKey(eventMountKey);
  }

  return (
    <section aria-label="Mapa Windy" className={`${PANEL_SECTION_CLASS} gap-2`}>
      <h2 className="sr-only">Mapa Windy</h2>

      <div className="flex flex-wrap items-center justify-between gap-2 pr-28 portrait:pr-0">
        <div className="min-h-6 text-xs text-muted-foreground">
          {isTimedOut ? (
            <p role="alert" className="text-sm text-destructive">
              O mapa do Windy demorou para responder.
            </p>
          ) : !isLoaded && shouldMountIframe ? (
            <p role="status">Carregando mapa do Windy…</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRetry}
            className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
          >
            Tentar novamente
          </button>
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
          >
            Abrir no Windy
          </a>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-base border border-border bg-card">
        {mountKey ? (
          <iframe
            key={mountKey}
            title="Mapa meteorológico Windy"
            src={embedUrl}
            onLoad={() => handleIframeLoad(mountKey)}
            referrerPolicy="no-referrer"
            sandbox={WINDY_IFRAME_SANDBOX}
            className="h-full w-full border-0"
          />
        ) : null}
      </div>
    </section>
  );
}
