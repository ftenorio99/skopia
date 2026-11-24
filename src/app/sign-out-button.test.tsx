import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { authClient } from "@/lib/auth/client";

import { SignOutButton } from "./sign-out-button";

const replace = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));

afterEach(() => cleanup());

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
