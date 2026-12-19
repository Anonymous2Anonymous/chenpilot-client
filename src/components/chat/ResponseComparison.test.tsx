import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResponseComparison } from "./ResponseComparison";
import type { ChatMessage } from "@/types";

vi.mock("highlight.js/styles/atom-one-dark.css", () => ({}));

const reply = (id: string, content: string): ChatMessage => ({
  id,
  type: "agent",
  content,
  timestamp: "2026-01-01T10:00:00.000Z",
});

describe("ResponseComparison (#675)", () => {
  it("renders nothing when closed", () => {
    render(<ResponseComparison responses={null} onClose={vi.fn()} />);
    expect(screen.queryByText("Compare responses")).not.toBeInTheDocument();
  });

  it("shows both responses side by side with neutral labels and a not-verified notice", () => {
    render(<ResponseComparison responses={[reply("a", "Fee is 100 stroops"), reply("b", "Fee is 200 stroops")]} onClose={vi.fn()} />);

    expect(within(screen.getByRole("region", { name: "Response A" })).getByText("Fee is 100 stroops")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Response B" })).getByText("Fee is 200 stroops")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Neither response has been verified as correct");
    // No ranking language
    expect(screen.queryByText(/better|best|correct answer|recommended|winner/i)).not.toBeInTheDocument();
  });

  it("closes and clears the selection", () => {
    const onClose = vi.fn();
    const onClearSelection = vi.fn();
    render(
      <ResponseComparison
        responses={[reply("a", "x"), reply("b", "y")]}
        onClose={onClose}
        onClearSelection={onClearSelection}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(onClearSelection).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});
