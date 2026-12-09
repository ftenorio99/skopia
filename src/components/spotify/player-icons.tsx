import type { ReactNode } from "react";

// Ícones do painel Spotify (SPEC-66), decorativos: o nome acessível fica no botão. Desenhados
// em `currentColor`, no viewBox 24 × 24, sem biblioteca externa.

export type PlayerIcon =
  | "shuffle"
  | "previous"
  | "play"
  | "pause"
  | "next"
  | "repeat"
  | "repeat-one"
  | "volume-down"
  | "volume-up"
  | "playlists"
  | "devices"
  | "note";

const SPEAKER = <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" />;

const REPEAT = (
  <>
    <path d="M5 11V9.5A2.5 2.5 0 0 1 7.5 7H18" />
    <path d="M15.5 4.5 18 7l-2.5 2.5" />
    <path d="M19 13v1.5a2.5 2.5 0 0 1-2.5 2.5H6" />
    <path d="M8.5 19.5 6 17l2.5-2.5" />
  </>
);

const PATHS: Record<PlayerIcon, ReactNode> = {
  shuffle: (
    <>
      <path d="M4 7h3.2c1.4 0 2.6.7 3.4 1.8l2.8 4.4c.8 1.1 2 1.8 3.4 1.8H20" />
      <path d="M4 17h3.2c1.4 0 2.6-.7 3.4-1.8l.4-.6" />
      <path d="M13 9.4l.4-.6c.8-1.1 2-1.8 3.4-1.8H20" />
      <path d="M17.5 4.5 20 7l-2.5 2.5" />
      <path d="M17.5 14.5 20 17l-2.5 2.5" />
    </>
  ),
  previous: (
    <>
      <path d="M18 5.5v13l-9-6.5z" fill="currentColor" stroke="none" />
      <path d="M6 5.5v13" />
    </>
  ),
  play: <path d="M8 5v14l11-7z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  next: (
    <>
      <path d="M6 5.5v13l9-6.5z" fill="currentColor" stroke="none" />
      <path d="M18 5.5v13" />
    </>
  ),
  repeat: REPEAT,
  "repeat-one": (
    <>
      {REPEAT}
      <text
        x="12"
        y="14.6"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="700"
        fill="currentColor"
        stroke="none"
      >
        1
      </text>
    </>
  ),
  "volume-down": (
    <>
      {SPEAKER}
      <path d="M15.5 12h4.5" />
    </>
  ),
  "volume-up": (
    <>
      {SPEAKER}
      <path d="M15.5 12h4.5M17.75 9.75v4.5" />
    </>
  ),
  playlists: (
    <>
      <path d="M4 6.5h11M4 11h11M4 15.5h6" />
      <path d="M16.5 18.5v-7l3.5-1" />
      <circle cx="15" cy="18.5" r="1.75" fill="currentColor" stroke="none" />
    </>
  ),
  devices: (
    <>
      <rect x="3.5" y="5" width="11" height="9" rx="1.5" />
      <path d="M6.5 18h5M9 14v4" />
      <rect x="16.5" y="8" width="4.5" height="10.5" rx="1" />
    </>
  ),
  note: (
    <>
      <path d="M9.5 17.5V6.5l9-2v11" />
      <circle cx="7.5" cy="17.5" r="2.25" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="15.5" r="2.25" fill="currentColor" stroke="none" />
    </>
  ),
};

export function PlayerGlyph({ icon, className }: { icon: PlayerIcon; className: string }) {
  return (
    <svg
      aria-hidden="true"
      data-icon={icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {PATHS[icon]}
    </svg>
  );
}
