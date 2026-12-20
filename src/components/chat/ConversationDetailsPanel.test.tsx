import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConversationDetailsPanel } from "./ConversationDetailsPanel";

describe("ConversationDetailsPanel (#670, #671, #672)", () => {
  const props = {
    title: "Budget",
    participants: [
      { id: "u1", displayName: "Ada", role: "owner" as const },
      { id: "chenpilot-agent", displayName: "ChenPilot", role: "agent" as const },
    ],
    activity: [
      { id: "e1", kind: "renamed" as const, timestamp: "2026-01-01T11:00:00Z", actorName: "Ada", to: "Budget" },
    ],
    currentUserId: "u1",
    notificationLevel: "default" as const,
  };

  it("lists participants with roles and the activity timeline", () => {
    render(<ConversationDetailsPanel {...props} onNotificationLevelChange={vi.fn()} onClose={vi.fn()} />);
    const participants = screen.getByRole("region", { name: /Participants/ });
    expect(within(participants).getByText("Owner")).toBeInTheDocument();
    expect(within(participants).getByText("AI agent")).toBeInTheDocument();
    expect(within(participants).getByText("(you)")).toBeInTheDocument();
    const timeline = screen.getByRole("list", { name: "Conversation activity timeline" });
    expect(timeline).toHaveTextContent('Ada renamed the conversation to "Budget"');
  });

  it("changes the notification level for this conversation and closes on Escape", () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    render(<ConversationDetailsPanel {...props} onNotificationLevelChange={onChange} onClose={onClose} />);
    expect(screen.getByRole("radio", { name: /Use global setting/ })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: /Mute/ }));
    expect(onChange).toHaveBeenCalledWith("muted");
    fireEvent.keyDown(screen.getByRole("complementary", { name: "Conversation details" }), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
