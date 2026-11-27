import { describe, expect, it } from "vitest";

import { parseProductivityRequest } from "./request";

describe("corpo do POST /api/productivity (CA25)", () => {
  it.each([
    { kind: "pomodoro", action: "select-mode", mode: "focus" },
    { kind: "pomodoro", action: "select-mode", mode: "short-break" },
    { kind: "pomodoro", action: "select-mode", mode: "long-break" },
    { kind: "pomodoro", action: "start" },
    { kind: "pomodoro", action: "pause" },
    { kind: "pomodoro", action: "reset" },
    { kind: "pomodoro", action: "next-phase" },
    { kind: "pomodoro", action: "dismiss" },
    { kind: "timer", action: "select-duration", minutes: 5 },
    { kind: "timer", action: "select-duration", minutes: 10 },
    { kind: "timer", action: "select-duration", minutes: 15 },
    { kind: "timer", action: "select-duration", minutes: 30 },
    { kind: "timer", action: "start" },
    { kind: "timer", action: "pause" },
    { kind: "timer", action: "reset" },
    { kind: "timer", action: "dismiss" },
  ])("aceita %j", (body) => {
    expect(parseProductivityRequest(body)).toEqual(body);
  });

  it.each([
    ["nulo", null],
    ["texto", "start"],
    ["array", [{ kind: "timer", action: "start" }]],
    ["kind desconhecido", { kind: "stopwatch", action: "start" }],
    ["action desconhecida", { kind: "pomodoro", action: "skip" }],
    ["next-phase no timer", { kind: "timer", action: "next-phase" }],
    ["mode <script>", { kind: "pomodoro", action: "select-mode", mode: "<script>" }],
    ["select-mode sem mode", { kind: "pomodoro", action: "select-mode" }],
    ["minutes 0", { kind: "timer", action: "select-duration", minutes: 0 }],
    ["minutes 7", { kind: "timer", action: "select-duration", minutes: 7 }],
    ["minutes 31", { kind: "timer", action: "select-duration", minutes: 31 }],
    ["minutes como texto", { kind: "timer", action: "select-duration", minutes: "10" }],
    ["campo a mais", { kind: "timer", action: "start", userId: "outro" }],
    ["mode no start", { kind: "pomodoro", action: "start", mode: "focus" }],
    ["minutes no pomodoro", { kind: "pomodoro", action: "select-mode", mode: "focus", minutes: 5 }],
  ])("recusa %s", (_name, body) => {
    expect(parseProductivityRequest(body)).toBeNull();
  });
});
