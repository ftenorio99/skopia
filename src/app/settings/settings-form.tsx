"use client";

import {
  startTransition,
  useActionState,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";

import {
  COMMON_TIMEZONES,
  MAX_CLOCK_LABEL_LENGTH,
  MAX_CLOCKS,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import { DEFAULT_NIGHT_MODE, type NightModeConfig } from "@/lib/preferences/night-mode";
import { CheckIcon } from "@/components/cabine-v2/icons";
import { IdentityThumbnail } from "@/components/cabine-v2/identity-thumbnail";
import {
  ACCENT_CHOICES,
  IDENTITIES,
  THEMES,
  type AccentChoice,
  type Identity,
  type Theme,
} from "@/lib/preferences/options";
import {
  DEFAULT_POMODORO_DURATIONS,
  MAX_POMODORO_MINUTES,
  MIN_POMODORO_MINUTES,
  type PomodoroDurations,
} from "@/lib/preferences/pomodoro-durations";
import {
  DEFAULT_PRODUCTIVITY_ALERTS,
  type ProductivityAlertMode,
  type ProductivityAlertsConfig,
} from "@/lib/preferences/productivity-alerts";
import { MAX_ATTENTION_REPOS } from "@/lib/preferences/attention-repos";
import {
  MAX_WEATHER_LOCATION_NAME_LENGTH,
  type WeatherLocation,
} from "@/lib/preferences/weather-location";
import {
  getAudioStatus,
  getNotificationStatus,
  isVibrationSupported,
  playAlertChime,
  requestNotificationPermission,
  unlockAudio,
  type AudioStatus,
  type NotificationStatus,
} from "@/lib/productivity/alerts";

import type { SaveState } from "./actions";

export type PanelItem = { id: string; title: string; visible: boolean };

export type SettingsFormProps = {
  // Identidade resolvida (nula ou inválida vale cockpit) e cor de ação como escolhida, com
  // "Cor da identidade" para o nulo (SPEC-64).
  identity: Identity;
  theme: Theme;
  accent: AccentChoice;
  // Todos os painéis do registro, na ordem salva.
  panels: PanelItem[];
  initial: string;
  clocks: ClockConfig[];
  weatherLocation: WeatherLocation | null;
  nightMode?: NightModeConfig;
  pomodoroDurations?: PomodoroDurations;
  productivityAlerts?: ProductivityAlertsConfig;
  // Repositórios da Central de Atenção (SPEC-85), um `dono/nome` por item.
  attentionRepos?: string[];
  action: (state: SaveState, formData: FormData) => Promise<SaveState>;
};

type ClockEntry = {
  key: number;
  timeZone: string;
  label: string;
};

// Classes dos tokens do Cabine v2 (docs/design.md, "Cabine v2" e "Configurações").
const LEGEND_CLASS = "mb-2 text-xs uppercase tracking-[0.08em] text-v2-muted";
const OPTION_CLASS =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-v2-control px-3 has-[:checked]:bg-v2-control has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-v2-focus";
const CONTROL_CLASS = "size-5 accent-v2-accent";
const SMALL_BUTTON_CLASS =
  "min-h-11 min-w-11 rounded-v2-control border border-v2-border px-3 text-sm text-v2-foreground hover:bg-v2-control focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus disabled:cursor-not-allowed disabled:opacity-50";
const FIELD_LABEL_CLASS = "text-xs uppercase tracking-[0.08em] text-v2-muted";
const INPUT_CLASS =
  "min-h-11 w-full rounded-v2-control border border-v2-border bg-v2-control px-3 text-sm text-v2-foreground placeholder:text-v2-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";
const BUTTON_CLASS =
  "min-h-11 w-full rounded-v2-control bg-v2-accent px-4 font-semibold text-v2-on-accent hover:opacity-90 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus disabled:cursor-not-allowed disabled:opacity-50";

const IDLE: SaveState = { status: "idle" };

const POMODORO_FIELDS: { key: keyof PomodoroDurations; name: string; label: string }[] = [
  { key: "focus", name: "pomodoroFocus", label: "Foco" },
  { key: "shortBreak", name: "pomodoroShortBreak", label: "Pausa curta" },
  { key: "longBreak", name: "pomodoroLongBreak", label: "Pausa longa" },
];

const ALERT_MODE_OPTIONS: { value: ProductivityAlertMode; label: string }[] = [
  { value: "visual", label: "Só visual" },
  { value: "visual-vibration", label: "Visual e vibração" },
  { value: "visual-sound", label: "Visual e som" },
];

const AUDIO_STATUS_LABELS: Record<AudioStatus, string> = {
  ready: "Áudio ativado neste navegador",
  "needs-gesture": "Toque para ativar o áudio",
  unavailable: "Áudio indisponível neste navegador",
};

const NOTIFICATION_STATUS_LABELS: Record<NotificationStatus, string> = {
  granted: "Permissão: permitida",
  denied: "Permissão: bloqueada no navegador",
  default: "Permissão: não solicitada",
  unavailable: "Notificações indisponíveis neste navegador",
};

function subscribeNoop() {
  return () => {};
}

// Formulário de /settings (SPEC-10): identidade (SPEC-64), tema, cor de ação, painéis e o resto,
// gravados juntos em "Salvar". As miniaturas e as amostras de cor mostram a escolha antes disso.
export function SettingsForm(props: SettingsFormProps) {
  const [identity, setIdentity] = useState(props.identity);
  const [theme, setTheme] = useState(props.theme);
  const [accent, setAccent] = useState(props.accent);
  const [panels, setPanels] = useState(props.panels);
  const [initial, setInitial] = useState(props.initial);
  const nextClockKey = useRef(props.clocks.length);
  const [clocks, setClocks] = useState<ClockEntry[]>(() =>
    props.clocks.map((clock, index) => ({
      key: index,
      timeZone: clock.timeZone,
      label: clock.label ?? "",
    })),
  );
  const [weatherName, setWeatherName] = useState(props.weatherLocation?.name ?? "");
  const [weatherLatitude, setWeatherLatitude] = useState(
    props.weatherLocation ? String(props.weatherLocation.latitude) : "",
  );
  const [weatherLongitude, setWeatherLongitude] = useState(
    props.weatherLocation ? String(props.weatherLocation.longitude) : "",
  );
  const [weatherTimeZone, setWeatherTimeZone] = useState(props.weatherLocation?.timeZone ?? "");
  const nightMode = props.nightMode ?? DEFAULT_NIGHT_MODE;
  const [nightEnabled, setNightEnabled] = useState(nightMode.enabled);
  const [nightStart, setNightStart] = useState(nightMode.start);
  const [nightEnd, setNightEnd] = useState(nightMode.end);
  // Texto do campo, não número: o servidor valida e recusa o que não for inteiro de 1 a 180.
  const [pomodoro, setPomodoro] = useState(() => {
    const saved = props.pomodoroDurations ?? DEFAULT_POMODORO_DURATIONS;
    return {
      focus: String(saved.focus),
      shortBreak: String(saved.shortBreak),
      longBreak: String(saved.longBreak),
    };
  });
  const savedAlerts = props.productivityAlerts ?? DEFAULT_PRODUCTIVITY_ALERTS;
  const [alertMode, setAlertMode] = useState<ProductivityAlertMode>(savedAlerts.alertMode);
  const [notifyOnComplete, setNotifyOnComplete] = useState(savedAlerts.notifyOnComplete);
  // Texto livre, um por linha: o servidor normaliza e valida (SPEC-85).
  const [attentionRepos, setAttentionRepos] = useState(() =>
    (props.attentionRepos ?? []).join("\n"),
  );
  const detectedAudio = useSyncExternalStore(
    subscribeNoop,
    getAudioStatus,
    () => "needs-gesture" as const,
  );
  const [audioOverride, setAudioOverride] = useState<AudioStatus | null>(null);
  const audioStatus = audioOverride ?? detectedAudio;
  const vibrationSupported = useSyncExternalStore(subscribeNoop, isVibrationSupported, () => true);
  const detectedNotification = useSyncExternalStore(
    subscribeNoop,
    getNotificationStatus,
    () => "default" as const,
  );
  const [notificationOverride, setNotificationOverride] = useState<NotificationStatus | null>(null);
  const notificationStatus = notificationOverride ?? detectedNotification;
  const [state, formAction, pending] = useActionState(props.action, IDLE);

  // O FormData sai do DOM no envio, e o React não limpa o formulário depois da action
  // (o estado controlado continua com o que a pessoa escolheu). Enquanto um envio está em
  // andamento, outro não sai (CA14).
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  function move(index: number, delta: -1 | 1) {
    setPanels((current) => {
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(index + delta, 0, item);
      return next;
    });
  }

  function toggleVisible(id: string) {
    setPanels((current) =>
      current.map((panel) => (panel.id === id ? { ...panel, visible: !panel.visible } : panel)),
    );
  }

  function addClock() {
    setClocks((current) => {
      if (current.length >= MAX_CLOCKS) return current;
      const key = nextClockKey.current;
      nextClockKey.current += 1;
      return [...current, { key, timeZone: "", label: "" }];
    });
  }

  function removeClock(key: number) {
    setClocks((current) => current.filter((clock) => clock.key !== key));
  }

  function updateClock(key: number, field: "timeZone" | "label", value: string) {
    setClocks((current) =>
      current.map((clock) => (clock.key === key ? { ...clock, [field]: value } : clock)),
    );
  }

  return (
    // `noValidate`: a validação é do servidor, com a mensagem do campo (SPEC-37, CA24), e não a
    // bolha do navegador para os limites dos campos numéricos.
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      <fieldset>
        <legend className={LEGEND_CLASS}>Identidade visual</legend>
        <div className="grid grid-cols-3 gap-2">
          {IDENTITIES.map((option) => {
            const checked = identity === option.code;
            const nameId = `identity-name-${option.code}`;
            const descriptionId = `identity-description-${option.code}`;
            return (
              <label
                key={option.code}
                data-testid={`identity-option-${option.code}`}
                className={`flex min-w-0 cursor-pointer flex-col gap-2 rounded-v2-card bg-v2-surface has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-v2-focus ${checked ? "border-2 border-v2-accent p-1.5" : "border border-v2-border p-[calc(0.375rem+1px)]"}`}
              >
                <input
                  type="radio"
                  name="identity"
                  value={option.code}
                  checked={checked}
                  onChange={() => setIdentity(option.code)}
                  aria-labelledby={nameId}
                  aria-describedby={descriptionId}
                  className="sr-only"
                />
                <IdentityThumbnail identity={option.code} theme={theme} accentChoice={accent} />
                {/* Na viewport estreita, a marca fica acima do nome, para o texto ter a largura
                    inteira do cartão. */}
                <span className="flex flex-col items-start gap-1 min-[600px]:flex-row min-[600px]:gap-1.5">
                  <span
                    aria-hidden="true"
                    data-testid="identity-check"
                    className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${checked ? "bg-v2-accent text-v2-on-accent" : "border border-v2-border"}`}
                  >
                    {checked && <CheckIcon />}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span id={nameId} className="text-sm font-semibold break-words">
                      {option.label}
                    </span>
                    <span id={descriptionId} className="text-xs break-words text-v2-muted">
                      {option.description}
                    </span>
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Tema</legend>
        <div className="flex flex-wrap gap-2">
          {THEMES.map((option) => (
            <label key={option.code} className={OPTION_CLASS}>
              <input
                type="radio"
                name="theme"
                value={option.code}
                checked={theme === option.code}
                onChange={() => setTheme(option.code)}
                className={CONTROL_CLASS}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Cor de ação</legend>
        <div className="flex flex-wrap gap-2">
          {ACCENT_CHOICES.map((option) => (
            <label key={option.code} className={OPTION_CLASS}>
              <input
                type="radio"
                name="accent"
                value={option.code}
                checked={accent === option.code}
                onChange={() => setAccent(option.code)}
                className={CONTROL_CLASS}
              />
              {/* Amostra no escopo da identidade e do tema marcados: a "Cor da identidade"
                  mostra o acento da identidade, e as outras, a cor explícita no v2. */}
              <span
                data-testid={`accent-swatch-${option.code}`}
                data-identity={identity}
                data-accent-choice={option.code}
                aria-hidden="true"
                className={`${theme} size-4 rounded-full bg-v2-accent`}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Painéis</legend>
        <ol className="flex flex-col gap-2">
          {panels.map((panel, index) => (
            <li
              key={panel.id}
              className="flex flex-wrap items-center gap-2 rounded-v2-card border border-v2-border bg-v2-surface px-3 py-2"
            >
              <input type="hidden" name="order" value={panel.id} />
              {!panel.visible && <input type="hidden" name="hidden" value={panel.id} />}
              <span className="min-w-24 flex-1 font-semibold">{panel.title}</span>
              <label className={OPTION_CLASS}>
                <input
                  type="checkbox"
                  checked={panel.visible}
                  onChange={() => toggleVisible(panel.id)}
                  aria-label={`${panel.title} visível`}
                  className={CONTROL_CLASS}
                />
                Visível
              </label>
              <label className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="initial"
                  value={panel.id}
                  checked={initial === panel.id}
                  onChange={() => setInitial(panel.id)}
                  aria-label={`${panel.title} inicial`}
                  className={CONTROL_CLASS}
                />
                Inicial
              </label>
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label={`Subir ${panel.title}`}
                className={SMALL_BUTTON_CLASS}
              >
                Subir
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === panels.length - 1}
                aria-label={`Descer ${panel.title}`}
                className={SMALL_BUTTON_CLASS}
              >
                Descer
              </button>
            </li>
          ))}
        </ol>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Relógios (outros fusos)</legend>
        <datalist id="common-timezones">
          {COMMON_TIMEZONES.map((tz) => (
            <option key={tz} value={tz} />
          ))}
        </datalist>
        <div className="flex flex-col gap-3">
          {clocks.map((clock, index) => {
            const tzId = `clock-tz-${clock.key}`;
            const labelId = `clock-label-${clock.key}`;
            return (
              <div
                key={clock.key}
                className="flex flex-col gap-3 rounded-v2-card border border-v2-border bg-v2-surface p-3"
              >
                <div className="flex flex-col gap-2">
                  <label htmlFor={tzId} className={FIELD_LABEL_CLASS}>
                    Fuso horário
                  </label>
                  <input
                    id={tzId}
                    type="text"
                    name="clockTimeZone"
                    list="common-timezones"
                    value={clock.timeZone}
                    onChange={(event) => updateClock(clock.key, "timeZone", event.target.value)}
                    placeholder="Ex.: America/New_York"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor={labelId} className={FIELD_LABEL_CLASS}>
                    Rótulo (opcional)
                  </label>
                  <input
                    id={labelId}
                    type="text"
                    name="clockLabel"
                    maxLength={MAX_CLOCK_LABEL_LENGTH}
                    value={clock.label}
                    onChange={(event) => updateClock(clock.key, "label", event.target.value)}
                    placeholder="Ex.: Nova York"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeClock(clock.key)}
                    aria-label={`Remover relógio ${index + 1}`}
                    className={SMALL_BUTTON_CLASS}
                  >
                    Remover
                  </button>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={addClock}
            disabled={clocks.length >= MAX_CLOCKS}
            className={`${SMALL_BUTTON_CLASS} w-full`}
          >
            Adicionar relógio
          </button>
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Local do clima</legend>
        <div className="flex flex-col gap-3 rounded-v2-card border border-v2-border bg-v2-surface p-3">
          <div className="flex flex-col gap-2">
            <label htmlFor="weather-name" className={FIELD_LABEL_CLASS}>
              Nome do local
            </label>
            <input
              id="weather-name"
              type="text"
              name="weatherName"
              maxLength={MAX_WEATHER_LOCATION_NAME_LENGTH}
              value={weatherName}
              onChange={(event) => setWeatherName(event.target.value)}
              placeholder="Ex.: Brasília"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 portrait:grid-cols-1">
            <div className="flex flex-col gap-2">
              <label htmlFor="weather-latitude" className={FIELD_LABEL_CLASS}>
                Latitude
              </label>
              <input
                id="weather-latitude"
                type="text"
                inputMode="decimal"
                name="weatherLatitude"
                value={weatherLatitude}
                onChange={(event) => setWeatherLatitude(event.target.value)}
                placeholder="Ex.: -15.79"
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="weather-longitude" className={FIELD_LABEL_CLASS}>
                Longitude
              </label>
              <input
                id="weather-longitude"
                type="text"
                inputMode="decimal"
                name="weatherLongitude"
                value={weatherLongitude}
                onChange={(event) => setWeatherLongitude(event.target.value)}
                placeholder="Ex.: -47.88"
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="weather-timezone" className={FIELD_LABEL_CLASS}>
              Fuso horário
            </label>
            <input
              id="weather-timezone"
              type="text"
              name="weatherTimeZone"
              list="common-timezones"
              value={weatherTimeZone}
              onChange={(event) => setWeatherTimeZone(event.target.value)}
              placeholder="Ex.: America/Sao_Paulo"
              className={INPUT_CLASS}
            />
          </div>
          <p className="text-xs text-v2-muted">
            Deixe os quatro campos vazios para não mostrar o clima.
          </p>
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Modo noturno</legend>
        <div className="flex flex-col gap-3 rounded-v2-card border border-v2-border bg-v2-surface p-3">
          <label className={OPTION_CLASS}>
            <input
              type="checkbox"
              name="nightEnabled"
              checked={nightEnabled}
              onChange={(event) => setNightEnabled(event.target.checked)}
              className={CONTROL_CLASS}
            />
            Ativar modo noturno
          </label>
          <div className="grid grid-cols-2 gap-3 portrait:grid-cols-1">
            <div className="flex flex-col gap-2">
              <label htmlFor="night-start" className={FIELD_LABEL_CLASS}>
                Início
              </label>
              <input
                id="night-start"
                type="time"
                name="nightStart"
                step={60}
                value={nightStart}
                onChange={(event) => setNightStart(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="night-end" className={FIELD_LABEL_CLASS}>
                Fim
              </label>
              <input
                id="night-end"
                type="time"
                name="nightEnd"
                step={60}
                value={nightEnd}
                onChange={(event) => setNightEnd(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <p className="text-xs text-v2-muted">
            Na janela, o painel mostra o relógio e o clima em tela escura e pausa as atualizações.
          </p>
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Produtividade</legend>
        <div className="flex flex-col gap-3 rounded-v2-card border border-v2-border bg-v2-surface p-3">
          <div className="grid grid-cols-3 gap-3 portrait:grid-cols-1">
            {POMODORO_FIELDS.map(({ key, name, label }) => {
              const id = `pomodoro-${key}`;
              return (
                <div key={key} className="flex flex-col gap-2">
                  <label htmlFor={id} className={FIELD_LABEL_CLASS}>
                    {label}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={id}
                      type="number"
                      name={name}
                      min={MIN_POMODORO_MINUTES}
                      max={MAX_POMODORO_MINUTES}
                      step={1}
                      inputMode="numeric"
                      value={pomodoro[key]}
                      onChange={(event) =>
                        setPomodoro((current) => ({ ...current, [key]: event.target.value }))
                      }
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                    <span className="text-sm text-v2-muted">min</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-v2-muted">Uma duração nova vale a partir da próxima fase.</p>

          <div className="flex flex-col gap-2 border-t border-v2-border pt-3">
            <span className={FIELD_LABEL_CLASS}>Alertas</span>
            <div className="flex flex-wrap gap-2">
              {ALERT_MODE_OPTIONS.map((option) => (
                <label key={option.value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="productivityAlertMode"
                    value={option.value}
                    checked={alertMode === option.value}
                    onChange={() => setAlertMode(option.value)}
                    className={CONTROL_CLASS}
                  />
                  {option.label}
                </label>
              ))}
            </div>
            {!vibrationSupported && (
              <p className="text-xs text-v2-muted">Vibração indisponível neste navegador.</p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  const status = await unlockAudio();
                  await playAlertChime();
                  setAudioOverride(status);
                }}
                className={SMALL_BUTTON_CLASS}
              >
                Testar som
              </button>
              <span className="text-xs text-v2-muted">{AUDIO_STATUS_LABELS[audioStatus]}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className={OPTION_CLASS}>
                <input
                  type="checkbox"
                  name="productivityNotify"
                  checked={notifyOnComplete}
                  onChange={(event) => setNotifyOnComplete(event.target.checked)}
                  className={CONTROL_CLASS}
                />
                Notificação do navegador
              </label>
              {notificationStatus === "default" && (
                <button
                  type="button"
                  onClick={async () => {
                    const next = await requestNotificationPermission();
                    setNotificationOverride(next);
                  }}
                  className={SMALL_BUTTON_CLASS}
                >
                  Permitir notificações
                </button>
              )}
            </div>
            <p className="text-xs text-v2-muted">
              {NOTIFICATION_STATUS_LABELS[notificationStatus]}
            </p>
          </div>
        </div>
      </fieldset>

      <fieldset id="central-de-atencao" className="scroll-mt-4">
        <legend className={LEGEND_CLASS}>Central de Atenção</legend>
        <div className="flex flex-col gap-2 rounded-v2-card border border-v2-border bg-v2-surface p-3">
          <label htmlFor="attention-repos" className={FIELD_LABEL_CLASS}>
            Repositórios (um por linha, dono/nome)
          </label>
          <textarea
            id="attention-repos"
            name="attentionRepos"
            rows={4}
            value={attentionRepos}
            onChange={(event) => setAttentionRepos(event.target.value)}
            aria-describedby="attention-repos-help"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="ftenorio99/skopia"
            className={`${INPUT_CLASS} min-h-24 resize-y py-2 font-mono`}
          />
          <p id="attention-repos-help" className="text-xs text-v2-muted">
            Até {MAX_ATTENTION_REPOS}. O token de leitura fica no servidor.
          </p>
        </div>
      </fieldset>

      <button type="submit" disabled={pending} className={BUTTON_CLASS}>
        {pending ? "Salvando…" : "Salvar"}
      </button>
      {!pending && state.status === "saved" && (
        <p role="status" className="text-sm text-v2-muted">
          Preferências salvas.
        </p>
      )}
      {!pending && state.status === "error" && (
        <p role="alert" className="text-sm text-v2-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
