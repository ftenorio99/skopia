"use client";

import { CheckboxMark } from "@/components/neobrutalism/checkbox";
import { ItemMedia } from "@/components/neobrutalism/item";
import type { AttentionCategory } from "@/lib/attention/types";
import { categoryTone } from "@/lib/attention/view";

import "./panels.css";

// Checkbox do kit numa tarefa (#156): vazio enquanto ela está aberta, marcado no "Confirmar" e na concluída.
export function NeobrutalTaskCheck({ phase }: { phase: "idle" | "armed" | "pending" | "done" }) {
  return <CheckboxMark checked={phase !== "idle"} data-testid="neobrutal-check" />;
}

// Ícone do Item do kit na Central de Atenção (#156): reforça a etiqueta escrita.
export function NeobrutalAttentionIcon({ category }: { category: AttentionCategory }) {
  if (category === "done") return <ItemMedia type="success" />;
  return <ItemMedia type={categoryTone(category) === "danger" ? "error" : "info"} />;
}
