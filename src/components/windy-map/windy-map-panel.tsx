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

type LoadStatus = "loading" | "loaded" | "timeout";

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

function WindyActionLinks({ externalUrl, onRetry }: { externalUrl: string; onRetry: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onRetry}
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
  );
}

// Instância isolada por montagem do iframe (A2): desmontar o componente encerra o timer,
// invalida callbacks pendentes e descarta o estado anterior de carregamento/timeout.
function WindyIframeInstance({
  embedUrl,
  externalUrl,
  onRetry,
}: {
  embedUrl: string;
  externalUrl: string;
  onRetry: () => void;
}) {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const sessionRef = useRef<{ cancelled: boolean; timer: number | null }>({
    cancelled: false,
    timer: null,
  });

  useEffect(() => {
    const session = { cancelled: false, timer: null as number | null };
    session.timer = window.setTimeout(() => {
      if (!session.cancelled) {
        setStatus((current) => (current === "loading" ? "timeout" : current));
      }
    }, WINDY_LOAD_TIMEOUT_MS);
    sessionRef.current = session;

    return () => {
      session.cancelled = true;
      if (session.timer !== null) {
        window.clearTimeout(session.timer);
        session.timer = null;
      }
    };
  }, []);

  function handleIframeLoad() {
    const session = sessionRef.current;
    if (session.cancelled) return;
    if (session.timer !== null) {
      window.clearTimeout(session.timer);
      session.timer = null;
    }
    setStatus("loaded");
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 pr-28 portrait:pr-0">
        <div className="min-h-6 text-xs text-muted-foreground">
          {status === "timeout" ? (
            <p role="alert" className="text-sm text-destructive">
              O mapa do Windy demorou para responder.
            </p>
          ) : status === "loading" ? (
            <p role="status">Carregando mapa do Windy…</p>
          ) : null}
        </div>
        <WindyActionLinks externalUrl={externalUrl} onRetry={onRetry} />
      </div>

      <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-base border border-border bg-card">
        <iframe
          title="Mapa meteorológico Windy"
          src={embedUrl}
          onLoad={handleIframeLoad}
          referrerPolicy="no-referrer"
          sandbox={WINDY_IFRAME_SANDBOX}
          className="h-full w-full border-0"
        />
      </div>
    </>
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
  const [retryAttempt, setRetryAttempt] = useState(1);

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

  if (!location || !embedUrl || !externalUrl) {
    return <UnconfiguredWindyPanel />;
  }

  function handleRetry() {
    setRetryAttempt((current) => current + 1);
  }

  return (
    <section aria-label="Mapa Windy" className={`${PANEL_SECTION_CLASS} gap-2`}>
      <h2 className="sr-only">Mapa Windy</h2>
      {shouldMountIframe ? (
        <WindyIframeInstance
          key={`${embedUrl}::${retryAttempt}`}
          embedUrl={embedUrl}
          externalUrl={externalUrl}
          onRetry={handleRetry}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-28 portrait:pr-0">
            <div className="min-h-6 text-xs text-muted-foreground" />
            <WindyActionLinks externalUrl={externalUrl} onRetry={handleRetry} />
          </div>
          <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-base border border-border bg-card" />
        </>
      )}
    </section>
  );
}
