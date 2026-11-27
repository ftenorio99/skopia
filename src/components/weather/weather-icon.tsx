"use client";

import { CONDITION_LABELS } from "@/lib/weather/conditions";
import type { WeatherCondition } from "@/lib/weather/types";

type WeatherIconProps = {
  condition: WeatherCondition;
  className?: string;
};

// Ícones SVG inline com currentColor para as 8 condições WMO (SPEC-24).
export function WeatherIcon({ condition, className = "size-6" }: WeatherIconProps) {
  return (
    <svg
      role="img"
      aria-label={CONDITION_LABELS[condition]}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {condition === "clear" && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </>
      )}
      {condition === "partly-cloudy" && (
        <>
          <path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M17.66 6.34l1.41-1.41M15.947 12.65a4 4 0 0 0-5.925-4.128" />
          <path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" />
        </>
      )}
      {condition === "clouds" && <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />}
      {condition === "fog" && (
        <>
          <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
          <path d="M16 17H7M17 21H9" />
        </>
      )}
      {condition === "rain" && (
        <>
          <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
          <path d="M8 19v2M12 17v2M16 19v2" />
        </>
      )}
      {condition === "snow" && (
        <>
          <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
          <path d="M8 19h.01M12 17h.01M16 19h.01M10 21h.01M14 21h.01" />
        </>
      )}
      {condition === "thunderstorm" && (
        <>
          <path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973" />
          <path d="m13 12-3 5h4l-3 5" />
        </>
      )}
      {condition === "unknown" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.5-2.4 2-2.4 3.3M12 17h.01" />
        </>
      )}
    </svg>
  );
}
