import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CreateTaskLink } from "./create-task-link";

afterEach(cleanup);

describe("CreateTaskLink (SPEC-16, CA12)", () => {
  it("aponta para /tarefas numa aba nova, sem o token", () => {
    render(<CreateTaskLink href="http://kairo.test" />);

    const link = screen.getByRole("link", { name: "Nova tarefa no kairo" });
    expect(link.getAttribute("href")).toBe("http://kairo.test/tarefas");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    // SPEC-70 (CA11): desenho de controle v2.
    expect(link.className).toContain("bg-v2-control");
    expect(link.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("não aparece quando o endereço é null", () => {
    render(<CreateTaskLink href={null} />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
