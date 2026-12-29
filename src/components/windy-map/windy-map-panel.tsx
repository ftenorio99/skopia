"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { EvaContours } from "@/components/eva/lazy";
import { usePanelScope } from "@/components/runtime/panel-scope";
import { ScifiWindyTerminal } from "@/components/scifi/lazy";
import {
  AGENDA_CONTROL_CLASS,
  V2_GHOST_LINK_CLASS,
  WEATHER_EMPTY_CLASS,
  WEATHER_LABEL_CLASS,
  WINDY_BAR_CLASS,
  WINDY_CORNER_CLASS,
  WINDY_FRAME_CLASS,
  WINDY_MAP_CLASS,
} from "@/lib/cabine-v2/classes";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import {
  DEFAULT_WINDY_EMBED_URL,
  buildWindyEmbedUrl,
  buildWindyExternalUrl,
} from "@/lib/windy/config";

import { FoldedMapIcon, PinIcon } from "./windy-icons";

export const WINDY_LOAD_TIMEOUT_MS = 15_000;
export const WINDY_IFRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox";

// Painel no Cabine v2 (SPEC-71): coluna com a moldura do mapa e a barra de baixo, sem limite de
// tamanho, para o mapa crescer com a tela.
const PANEL_SECTION_CLASS = `relative flex h-full flex-col overflow-hidden ${PANEL_FRAME_CLASS}`;

// Cantoneiras do `precision`: dois traços por canto, só dentro do recuo de 4 px da moldura.
const CORNER_BARS = [
  "top-0 left-0 h-0.5 w-2.5",
  "top-0 left-0 h-2.5 w-0.5",
  "top-0 right-0 h-0.5 w-2.5",
  "top-0 right-0 h-2.5 w-0.5",
  "bottom-0 left-0 h-0.5 w-2.5",
  "bottom-0 left-0 h-2.5 w-0.5",
  "bottom-0 right-0 h-0.5 w-2.5",
  "bottom-0 right-0 h-2.5 w-0.5",
];

type LoadStatus = "loading" | "loaded" | "timeout";

// `false` no servidor e durante a hidratação, `true` depois dela.
const subscribeNothing = () => () => {};

function useHydrated() {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

function UnconfiguredWindyPanel() {
  return (
    <section
      aria-label="Mapa Windy"
      className={`${PANEL_SECTION_CLASS} items-center justify-center`}
    >
      <h2 className="sr-only">Mapa Windy</h2>
      <div data-testid="windy-empty" className={WEATHER_EMPTY_CLASS}>
        <FoldedMapIcon className="size-8 text-v2-muted" />
        <p className="text-sm text-v2-foreground">Local do clima não configurado.</p>
        <p className="text-xs text-v2-muted">Escolha a cidade em Configurações.</p>
        <Link
          href="/settings"
          className={`${AGENDA_CONTROL_CLASS} mt-1 px-4 text-sm whitespace-nowrap text-v2-foreground`}
        >
          Configurar
        </Link>
      </div>
    </section>
  );
}

function WindyStatus({ status }: { status: LoadStatus | null }) {
  if (status === "timeout") {
    return (
      <p role="alert" className="min-w-0 text-xs text-v2-danger">
        O mapa do Windy demorou para responder.
      </p>
    );
  }
  if (status === "loading") {
    return (
      <p role="status" className="min-w-0 text-xs text-v2-muted">
        Carregando mapa do Windy…
      </p>
    );
  }
  return null;
}

// Moldura e barra de baixo, iguais com e sem o iframe montado. Nada fica sobre a área do mapa:
// o estado de carregamento e de demora vai para a barra (SPEC-71).
function WindyLayout({
  locationName,
  status,
  externalUrl,
  onRetry,
  children,
}: {
  locationName: string;
  status: LoadStatus | null;
  externalUrl: string;
  onRetry: () => void;
  children?: ReactNode;
}) {
  const eva = useIsEva();
  const scifi = useIsScifi();
  return (
    <>
      <div data-testid="windy-frame" className={WINDY_FRAME_CLASS}>
        {CORNER_BARS.map((position) => (
          <span
            key={position}
            aria-hidden="true"
            data-testid="windy-corner"
            className={`${WINDY_CORNER_CLASS} ${position}`}
          />
        ))}
        <div className={WINDY_MAP_CLASS}>
          {eva && status !== "loaded" && <EvaContours status={status} />}
          {scifi && status !== "loaded" && <ScifiWindyTerminal status={status} />}
          {children}
        </div>
      </div>

      <div data-testid="windy-bar" className={WINDY_BAR_CLASS}>
        <div className="flex min-w-0 flex-1 basis-56 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex max-w-full min-w-0 items-center gap-1.5">
            <PinIcon className="size-4 shrink-0 text-v2-accent" />
            <span
              data-testid="windy-location"
              title={locationName}
              className={`${WEATHER_LABEL_CLASS} min-w-0 truncate`}
            >
              {locationName}
            </span>
          </span>
          <WindyStatus status={status} />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onRetry}
            className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
          >
            Tentar novamente
          </button>
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
          >
            Abrir no Windy
          </a>
        </div>
      </div>
    </>
  );
}

// Instância isolada por montagem do iframe (A2): desmontar o componente encerra o timer,
// invalida callbacks pendentes e descarta o estado anterior de carregamento/timeout.
function WindyIframeInstance({
  embedUrl,
  externalUrl,
  locationName,
  onRetry,
}: {
  embedUrl: string;
  externalUrl: string;
  locationName: string;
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
    <WindyLayout
      locationName={locationName}
      status={status}
      externalUrl={externalUrl}
      onRetry={onRetry}
    >
      <iframe
        title="Mapa meteorológico Windy"
        src={embedUrl}
        onLoad={handleIframeLoad}
        referrerPolicy="no-referrer"
        sandbox={WINDY_IFRAME_SANDBOX}
        className="h-full w-full border-0"
      />
    </WindyLayout>
  );
}

type WindyMapPanelProps = {
  location: WeatherLocation | null;
  embedBaseUrl?: string;
  // Permite sobrepor em testes unitários; no app vem do PanelScope.
  nightModeActive?: boolean;
};

// Painel Mapa Windy (F9 / SPEC-41, Cabine v2 pela SPEC-71): exibe o iframe oficial do Windy apenas quando o painel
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
  const hydrated = useHydrated();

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
      {/* O iframe só entra depois da hidratação: se viesse no HTML do servidor, o `load` poderia
          disparar antes de o `onLoad` existir e o painel ficaria preso em carregamento (issue 113). */}
      {shouldMountIframe && hydrated ? (
        <WindyIframeInstance
          key={`${embedUrl}::${retryAttempt}`}
          embedUrl={embedUrl}
          externalUrl={externalUrl}
          locationName={location.name}
          onRetry={handleRetry}
        />
      ) : (
        <WindyLayout
          locationName={location.name}
          status={shouldMountIframe ? "loading" : null}
          externalUrl={externalUrl}
          onRetry={handleRetry}
        />
      )}
    </section>
  );
}
