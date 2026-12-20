import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActionConfirmationDialog } from "./ActionConfirmationDialog";
import { ContinueResponseNotice } from "./ContinueResponseNotice";
import { ResponseVersionSwitcher } from "./ResponseVersionSwitcher";
import { ToolActivitySummary } from "./ToolActivitySummary";
import { detectConsequentialActions } from "@/utils/actionConfirmation";

describe("ContinueResponseNotice (#677)", () => {
  it("explains the cut-off and continues on click", () => {
    const onContinue = vi.fn();
    render(<ContinueResponseNotice onContinue={onContinue} />);
    expect(screen.getByText("This response was cut off before it finished.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue response" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("is disabled while continuing", () => {
    render(<ContinueResponseNotice onContinue={vi.fn()} isContinuing />);
    expect(screen.getByRole("button", { name: "Continuing…" })).toBeDisabled();
  });
});

describe("ResponseVersionSwitcher (#678)", () => {
  it("is hidden for a single version", () => {
    const { container } = render(<ResponseVersionSwitcher activeIndex={0} total={1} onSelect={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the position and moves between versions within bounds", () => {
    const onSelect = vi.fn();
    render(<ResponseVersionSwitcher activeIndex={1} total={3} onSelect={onSelect} />);
    expect(screen.getByText("Version 2 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous version" }));
    fireEvent.click(screen.getByRole("button", { name: "Next version" }));
    expect(onSelect.mock.calls).toEqual([[0], [2]]);
  });

  it("disables the arrows at the ends", () => {
    render(<ResponseVersionSwitcher activeIndex={0} total={2} onSelect={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Previous version" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next version" })).toBeEnabled();
  });
});

describe("ToolActivitySummary (#679)", () => {
  it("renders nothing without activity", () => {
    const { container } = render(<ToolActivitySummary items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("announces category labels only", () => {
    render(
      <ToolActivitySummary
        items={[
          { category: "wallet", status: "completed" },
          { category: "trading", status: "running" },
        ]}
      />,
    );
    const status = screen.getByRole("status", { name: "Agent activity" });
    expect(status).toHaveTextContent("Checking wallet balances — done");
    expect(status).toHaveTextContent("Getting swap and trade quotes…");
  });
});

describe("ActionConfirmationDialog (#680)", () => {
  const pending = {
    request: "Send 10 XLM to GABC",
    actions: detectConsequentialActions("Send 10 XLM to GABC"),
    kind: "send" as const,
  };

  it("renders nothing when there is nothing to review", () => {
    render(<ActionConfirmationDialog pending={null} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the exact request and what it may change", () => {
    render(<ActionConfirmationDialog pending={pending} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Send 10 XLM to GABC")).toBeInTheDocument();
    expect(screen.getByText("Send or transfer funds from your wallet")).toBeInTheDocument();
  });

  it("only proceeds on explicit confirmation", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ActionConfirmationDialog pending={pending} onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm and send" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("labels a regenerate confirmation", () => {
    render(
      <ActionConfirmationDialog pending={{ ...pending, kind: "regenerate" }} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByText("Regenerating runs this request again. It may:")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm and regenerate" })).toBeInTheDocument();
  });
});
