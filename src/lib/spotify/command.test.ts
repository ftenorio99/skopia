import { describe, expect, test } from "vitest";

import { parseSpotifyCommand, readSpotifyCommand, stepVolumeDown, stepVolumeUp } from "./command";

describe("parseSpotifyCommand e cálculo de volume", () => {
  test("aceita volume inteiro de 0 a 100 sem exigir múltiplo de 5", () => {
    expect(parseSpotifyCommand({ action: "volume", percent: 0 })).toEqual({
      action: "volume",
      percent: 0,
    });
    expect(parseSpotifyCommand({ action: "volume", percent: 63 })).toEqual({
      action: "volume",
      percent: 63,
    });
    expect(parseSpotifyCommand({ action: "volume", percent: 100 })).toEqual({
      action: "volume",
      percent: 100,
    });
  });

  test("rejeita volume inválido, negativo, acima de 100 ou não inteiro", () => {
    expect(parseSpotifyCommand({ action: "volume", percent: -1 })).toBeNull();
    expect(parseSpotifyCommand({ action: "volume", percent: 101 })).toBeNull();
    expect(parseSpotifyCommand({ action: "volume", percent: 63.5 })).toBeNull();
    expect(parseSpotifyCommand({ action: "volume", percent: "50" })).toBeNull();
    expect(parseSpotifyCommand({ action: "volume" })).toBeNull();
    expect(parseSpotifyCommand({ action: "unknown" })).toBeNull();
  });

  test("botões de volume calculam passos de 5 pontos percentuais com clamp [0, 100]", () => {
    expect(stepVolumeUp(63)).toBe(68);
    expect(stepVolumeDown(63)).toBe(58);
    expect(stepVolumeUp(98)).toBe(100);
    expect(stepVolumeDown(2)).toBe(0);
  });

  test("aceita ações de reprodução válidas e rejeita estados inválidos", () => {
    expect(parseSpotifyCommand({ action: "play" })).toEqual({ action: "play" });
    expect(parseSpotifyCommand({ action: "pause" })).toEqual({ action: "pause" });
    expect(parseSpotifyCommand({ action: "next" })).toEqual({ action: "next" });
    expect(parseSpotifyCommand({ action: "previous" })).toEqual({ action: "previous" });
    expect(parseSpotifyCommand({ action: "shuffle", state: true })).toEqual({
      action: "shuffle",
      state: true,
    });
    expect(parseSpotifyCommand({ action: "shuffle", state: "yes" })).toBeNull();
    expect(parseSpotifyCommand({ action: "repeat", state: "track" })).toEqual({
      action: "repeat",
      state: "track",
    });
    expect(parseSpotifyCommand({ action: "repeat", state: "all" })).toBeNull();
  });
});

test("CA6: aceita os comandos Connect e preserva IDs opacos válidos", () => {
  expect(
    parseSpotifyCommand({ action: "play_playlist", playlistId: "Q3z", deviceId: "d?e/f" }),
  ).toEqual({ action: "play_playlist", playlistId: "Q3z", deviceId: "d?e/f" });
  expect(parseSpotifyCommand({ action: "transfer_playback", deviceId: "device-1" })).toEqual({
    action: "transfer_playback",
    deviceId: "device-1",
  });
  for (const deviceId of ["", " a", "a ", "a\nb", "a\u007fb", 12, null]) {
    expect(parseSpotifyCommand({ action: "transfer_playback", deviceId })).toBeNull();
  }
  for (const playlistId of ["", "spotify:playlist:X", "a\n", "a/b", 12]) {
    expect(
      parseSpotifyCommand({ action: "play_playlist", playlistId, deviceId: "device-1" }),
    ).toBeNull();
  }
});

test("CA6: mede os bytes recebidos, inclusive BOM e caracteres multibyte", async () => {
  const command = { action: "transfer_playback", deviceId: "saída" };
  const encoder = new TextEncoder();
  const body = "\ufeff" + JSON.stringify(command);
  const headers = { "Content-Type": "application/json" };
  function requestOfSize(bytes: number) {
    return new Request("http://127.0.0.1/api/spotify/player/command", {
      method: "POST",
      headers,
      body: encoder.encode(body + " ".repeat(bytes - encoder.encode(body).byteLength)),
    });
  }
  const exact = requestOfSize(1024);
  expect(exact.headers.get("content-length")).toBeNull();
  await expect(readSpotifyCommand(exact)).resolves.toEqual(command);
  await expect(readSpotifyCommand(requestOfSize(1025))).resolves.toBeNull();
  await expect(readSpotifyCommand(requestOfSize(1027))).resolves.toBeNull();
});
