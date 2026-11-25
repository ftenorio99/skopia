import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { authClient } from "@/lib/auth/client";
import { createFakeStorage } from "@/test/fake-storage";

import { SignOutButton } from "./sign-out-button";

const replace = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function stubStorage() {
  const storage = createFakeStorage({
    "skopia:cache:A:tasks": "1",
    "skopia:cache:B:agenda": "1",
    outra: "1",
  });
  vi.spyOn(window, "localStorage", "get").mockReturnValue(storage);
  return storage;
}

test("Sair encerra a sessão e leva a /login", async () => {
  vi.mocked(authClient.signOut).mockResolvedValue({
    data: { success: true },
    error: null,
  } as never);
  render(<SignOutButton />);

  fireEvent.click(screen.getByRole("button", { name: "Sair" }));

  await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  expect(authClient.signOut).toHaveBeenCalledOnce();
});

test("Sair apaga todo o cache antes do signOut, sem tocar nas outras chaves", async () => {
  const storage = stubStorage();
  let sizeAtSignOut: number | undefined;
  vi.mocked(authClient.signOut).mockImplementation((async () => {
    sizeAtSignOut = storage.length;
    // Uma busca em andamento grava durante o signOut.
    storage.setItem("skopia:cache:A:tasks", "2");
  }) as never);
  render(<SignOutButton />);

  fireEvent.click(screen.getByRole("button", { name: "Sair" }));

  await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  expect(sizeAtSignOut).toBe(1);
  expect(storage.length).toBe(1);
  expect(storage.getItem("outra")).toBe("1");
});

test("com o signOut rejeitado, o cache já saiu e o botão volta", async () => {
  const storage = stubStorage();
  vi.mocked(authClient.signOut).mockRejectedValue(new Error("rede"));
  render(<SignOutButton />);

  fireEvent.click(screen.getByRole("button", { name: "Sair" }));

  await waitFor(() => expect(screen.getByRole("button", { name: "Sair" })).toBeDefined());
  expect(authClient.signOut).toHaveBeenCalledOnce();
  expect(storage.length).toBe(1);
  expect(storage.getItem("outra")).toBe("1");
  expect(replace).not.toHaveBeenCalled();
});
