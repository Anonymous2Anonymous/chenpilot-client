import { afterEach, describe, expect, it } from "vitest";
import {
  CONVERSATION_NOTIFICATIONS_KEY,
  getConversationNotificationLevel,
  setConversationNotificationLevel,
  shouldNotifyForConversation,
} from "./conversationNotifications";

describe("conversation notification controls (#670)", () => {
  afterEach(() => window.localStorage.clear());

  it("defaults to the global setting and stores levels per conversation", () => {
    expect(getConversationNotificationLevel("a")).toBe("default");
    setConversationNotificationLevel("a", "muted");
    setConversationNotificationLevel("b", "priority");
    expect(getConversationNotificationLevel("a")).toBe("muted");
    expect(getConversationNotificationLevel("b")).toBe("priority");
    expect(getConversationNotificationLevel("c")).toBe("default");
  });

  it("removes the stored entry when reset to default", () => {
    setConversationNotificationLevel("a", "muted");
    setConversationNotificationLevel("a", "default");
    expect(window.localStorage.getItem(CONVERSATION_NOTIFICATIONS_KEY)).toBeNull();
  });

  it("ignores corrupt or unknown stored values", () => {
    window.localStorage.setItem(CONVERSATION_NOTIFICATIONS_KEY, JSON.stringify({ a: "loud", b: "muted" }));
    expect(getConversationNotificationLevel("a")).toBe("default");
    expect(getConversationNotificationLevel("b")).toBe("muted");
    window.localStorage.setItem(CONVERSATION_NOTIFICATIONS_KEY, "{not json");
    expect(getConversationNotificationLevel("b")).toBe("default");
  });

  it("resolves the level independently of the global preference", () => {
    expect(shouldNotifyForConversation("default", true)).toBe(true);
    expect(shouldNotifyForConversation("default", false)).toBe(false);
    expect(shouldNotifyForConversation("muted", true)).toBe(false);
    expect(shouldNotifyForConversation("priority", false)).toBe(true);
  });
});
