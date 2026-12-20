import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@/types";
import {
  buildActivityTimeline,
  describeActivityEvent,
  resolveParticipants,
  sanitizeParticipants,
  withoutConversationEvents,
} from "./conversationDetails";

const eventMessage = (id: string, timestamp: string, rawData: Record<string, unknown>): ChatMessage => ({
  id,
  type: "system",
  content: "",
  timestamp,
  metadata: { type: "conversation_event", rawData },
});

describe("conversation participants (#671)", () => {
  it("validates, de-duplicates and orders participants by role", () => {
    const result = sanitizeParticipants([
      { id: "2", displayName: "Zed", role: "member" },
      { id: "1", displayName: "Ada", role: "owner" },
      { id: "1", displayName: "Duplicate", role: "admin" },
      { id: "3", name: "Bot", role: "agent" },
      { id: "4", displayName: "Eve", role: "superuser" },
      { displayName: "No id" },
      "garbage",
    ]);
    expect(result.map((p) => [p.displayName, p.role])).toEqual([
      ["Ada", "owner"],
      ["Eve", "member"],
      ["Zed", "member"],
      ["Bot", "agent"],
    ]);
  });

  it("falls back to the user and the agent when the backend sends no participants", () => {
    const result = resolveParticipants({ userId: "u1" }, { id: "u1", name: "Ada" });
    expect(result).toEqual([
      { id: "u1", displayName: "Ada", role: "owner" },
      { id: "chenpilot-agent", displayName: "ChenPilot", role: "agent" },
    ]);
  });
});

describe("conversation activity timeline (#672)", () => {
  it("merges activity and event messages in order and keeps them out of the transcript", () => {
    const messages: ChatMessage[] = [
      { id: "m1", type: "user", content: "hi", timestamp: "2026-01-01T10:00:00Z" },
      eventMessage("e2", "2026-01-01T12:00:00Z", { kind: "participant_added", actorName: "Ada", subjectName: "Bo" }),
      eventMessage("bad", "2026-01-01T13:00:00Z", { kind: "unknown_kind" }),
    ];
    const timeline = buildActivityTimeline(
      {
        createdAt: "2026-01-01T09:00:00Z",
        activity: [{ id: "e1", kind: "renamed", timestamp: "2026-01-01T11:00:00Z", actorName: "Ada", to: "Budget" }],
      },
      messages,
    );
    expect(timeline.map((event) => event.kind)).toEqual(["created", "renamed", "participant_added"]);
    expect(withoutConversationEvents(messages).map((m) => m.id)).toEqual(["m1"]);
  });

  it("describes events in plain language", () => {
    const base = { id: "x", timestamp: "2026-01-01T00:00:00Z" };
    expect(describeActivityEvent({ ...base, kind: "renamed", actorName: "Ada", from: "Old", to: "New" })).toBe(
      'Ada renamed the conversation from "Old" to "New"',
    );
    expect(describeActivityEvent({ ...base, kind: "role_changed", actorName: "Ada", subjectName: "Bo", from: "member", to: "admin" })).toBe(
      "Ada changed Bo's role from Member to Admin",
    );
    expect(describeActivityEvent({ ...base, kind: "participant_removed", subjectName: "Bo" })).toBe("Bo left");
  });
});
