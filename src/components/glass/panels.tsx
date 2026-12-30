"use client";

import { CheckboxMark } from "@/components/glass-ui/checkbox";
import { NotificationIcon } from "@/components/glass-ui/notification";
import type { AttentionCategory } from "@/lib/attention/types";
import { categoryTone } from "@/lib/attention/view";

import "./panels.css";

// Checkbox do kit numa tarefa (#148): vazio enquanto ela está aberta, marcado no "Confirmar" e na concluída.
export function GlassTaskCheck({ phase }: { phase: "idle" | "armed" | "pending" | "done" }) {
  return <CheckboxMark checked={phase !== "idle"} data-testid="glass-check" />;
}

// Ícone da Notification do kit num item da Central de Atenção (#148): reforça a etiqueta escrita.
export function GlassAttentionIcon({ category }: { category: AttentionCategory }) {
  if (category === "done") return <NotificationIcon type="success" />;
  return <NotificationIcon type={categoryTone(category) === "danger" ? "error" : "info"} />;
}
