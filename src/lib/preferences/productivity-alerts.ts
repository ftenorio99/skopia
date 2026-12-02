// Preferências de alertas da produtividade (SPEC-38). Funções puras: o banco e o formulário
// não são confiáveis.

export const ALERT_MODES = ["visual", "visual-vibration", "visual-sound"] as const;
export type ProductivityAlertMode = (typeof ALERT_MODES)[number];

export type ProductivityAlertsConfig = {
  alertMode: ProductivityAlertMode;
  notifyOnComplete: boolean;
};

export const DEFAULT_PRODUCTIVITY_ALERTS: ProductivityAlertsConfig = Object.freeze({
  alertMode: "visual-sound",
  notifyOnComplete: false,
});

export function isProductivityAlertMode(value: unknown): value is ProductivityAlertMode {
  return typeof value === "string" && (ALERT_MODES as readonly string[]).includes(value);
}

export function isProductivityAlertsConfig(value: unknown): value is ProductivityAlertsConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return isProductivityAlertMode(item.alertMode) && typeof item.notifyOnComplete === "boolean";
}
