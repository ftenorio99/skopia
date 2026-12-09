// Ícones decorativos do painel Mapa Windy (SPEC-71): traço em currentColor, sempre aria-hidden.

export function PinIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M8 14.5s4.5-4.2 4.5-7.75a4.5 4.5 0 0 0-9 0C3.5 10.3 8 14.5 8 14.5Z" />
      <circle cx="8" cy="6.75" r="1.6" />
    </svg>
  );
}

export function FoldedMapIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M4 8.5 11.5 5l9 3.5L28 5v18.5L20.5 27l-9-3.5L4 27Z" />
      <path d="M11.5 5v18.5M20.5 8.5V27" />
    </svg>
  );
}
