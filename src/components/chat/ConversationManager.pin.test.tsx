import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it } from "vitest";
import { store } from "@/store";
import { setConversations, setCurrentConversation } from "@/store/slices/chatSlice";
import { Conversation } from "@/types";
import { ConversationManager } from "./ConversationManager";
import { TagWidget } from "./TagWidget";

function conversation(id: string, updatedAt: string, pinned = false, tags: string[] = []): Conversation {
  return {
    id,
    title: id,
    isActive: true,
    createdAt: updatedAt,
    updatedAt,
    userId: "user-1",
    messageCount: 1,
    pinned,
    pinnedAt: pinned ? updatedAt : undefined,
    tags,
  };
}

describe("conversation pinning", () => {
  beforeEach(() => {
    store.dispatch(setCurrentConversation(null));
    const data = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => {
          data.set(key, value);
        },
        removeItem: (key: string) => {
          data.delete(key);
        },
        clear: () => data.clear(),
        key: () => null,
        length: 0,
      },
    });
    store.dispatch(setConversations([
      conversation("older-pinned", "2026-01-01T00:00:00.000Z", true, ["work"]),
      conversation("newer", "2026-10-01T00:00:00.000Z"),
    ]));
  });

  it("keeps pinned conversations above newer unpinned ones and persists the pin", () => {
    render(
      <Provider store={store}>
        <ConversationManager />
      </Provider>,
    );

    const titles = screen.getAllByRole("heading", { level: 4 }).map((node) => node.textContent);
    expect(titles[0]).toBe("older-pinned");
    expect(titles[1]).toBe("newer");

    fireEvent.click(screen.getByRole("button", { name: "Pin newer" }));
    const pinnedTitles = screen.getAllByRole("heading", { level: 4 }).map((node) => node.textContent);
    expect(pinnedTitles[0]).toBe("newer");
    expect(store.getState().chat.conversations.find((item) => item.id === "newer")?.pinned).toBe(true);
    expect(localStorage.getItem("conversations")).toContain("\"pinned\":true");

    fireEvent.click(screen.getByRole("button", { name: "Unpin newer" }));
    expect(store.getState().chat.conversations.find((item) => item.id === "newer")?.pinned).toBe(false);
  });

  it("names the tag removal action and hides its decorative icon", () => {
    render(
      <Provider store={store}>
        <ConversationManager />
      </Provider>,
    );

    const removeTagButton = screen.getByRole("button", { name: "Remove tag work from older-pinned" });
    expect(removeTagButton).toHaveAttribute("title", "Remove tag work from older-pinned");
    expect(removeTagButton.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

    fireEvent.click(removeTagButton);
    expect(screen.queryByRole("button", { name: "Remove tag work from older-pinned" })).not.toBeInTheDocument();
  });

  it("names tag management actions and hides their decorative icons", () => {
    store.dispatch(setCurrentConversation(conversation("active", "2026-10-01T00:00:00.000Z", false, ["work"])));

    render(
      <Provider store={store}>
        <TagWidget />
      </Provider>,
    );

    const manageButton = screen.getByRole("button", { name: "Manage conversation tags" });
    expect(manageButton).toHaveAttribute("title", "Manage conversation tags");
    expect(manageButton.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(manageButton);

    const removeTagButton = screen.getByRole("button", { name: "Remove tag work" });
    expect(removeTagButton).toHaveAttribute("title", "Remove tag work");
    expect(removeTagButton.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
