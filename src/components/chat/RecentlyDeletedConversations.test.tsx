import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecentlyDeletedConversations } from "./RecentlyDeletedConversations";
import { RECENTLY_DELETED_RETENTION_MS, type RecentlyDeletedConversation } from "@/utils/recentlyDeleted";

const entry: RecentlyDeletedConversation = {
  conversation: {
    id: "c1",
    title: "Swaps",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    userId: "u1",
    messageCount: 2,
  },
  messages: [],
  deletedAt: 0,
  expiresAt: RECENTLY_DELETED_RETENTION_MS,
};

describe("RecentlyDeletedConversations (#673)", () => {
  it("renders nothing when there is nothing to restore", () => {
    const { container } = render(<RecentlyDeletedConversations entries={[]} onRestore={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("states the retention window and time left, and restores on request", () => {
    const onRestore = vi.fn();
    render(<RecentlyDeletedConversations entries={[entry]} onRestore={onRestore} now={0} />);

    expect(screen.getByText(/can be restored for 7 days on this device/)).toBeInTheDocument();
    expect(screen.getByText("Expires in 7 days")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Restore Swaps" }));
    expect(onRestore).toHaveBeenCalledWith("c1");
  });

  it("offers permanent deletion only when a handler is given", () => {
    const onPurge = vi.fn();
    const { rerender } = render(<RecentlyDeletedConversations entries={[entry]} onRestore={vi.fn()} now={0} />);
    expect(screen.queryByRole("button", { name: "Delete Swaps permanently" })).not.toBeInTheDocument();

    rerender(<RecentlyDeletedConversations entries={[entry]} onRestore={vi.fn()} onPurge={onPurge} now={0} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete Swaps permanently" }));
    expect(onPurge).toHaveBeenCalledWith("c1");
  });
});
