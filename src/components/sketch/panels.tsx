"use client";

import { Avatar } from "@/components/sketchbook-ui/avatar";
import { Checkbox } from "@/components/sketchbook-ui/checkbox";
import type { AttentionCategory } from "@/lib/attention/types";
import { categoryTone } from "@/lib/attention/view";

import "./panels.css";

// Checkbox do kit numa tarefa (#166): vazio enquanto ela está aberta, riscado no "Confirmar" e marcado na concluída.
export function SketchTaskCheck({ phase }: { phase: "idle" | "armed" | "pending" | "done" }) {
  return <Checkbox checked={phase !== "idle"} draw={phase === "armed"} />;
}

// Avatar do kit na Central de Atenção (#166): o símbolo reforça a etiqueta escrita.
export function SketchAttentionIcon({ category }: { category: AttentionCategory }) {
  if (category === "done") return <Avatar type="success" />;
  return <Avatar type={categoryTone(category) === "danger" ? "error" : "info"} />;
}
