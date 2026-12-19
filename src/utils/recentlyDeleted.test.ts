import { beforeEach, describe, expect, it } from "vitest";
import type { Conversation } from "@/types";
import {
  RECENTLY_DELETED_KEY,
  RECENTLY_DELETED_LIMIT,
  RECENTLY_DELETED_RETENTION_MS,
  formatTimeRemaining,
  listRecentlyDeleted,
  purgeRecentlyDeleted,
  stashDeletedConversation,
  takeRecentlyDeleted,
} from "./recentlyDeleted";

const conversation = (id: string): Conversation => ({
  id,
  title: `Chat ${id}`,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  userId: "u1",
  messageCount: 1,
});

const message = { id: "m1", type: "user" as const, content: "hi", timestamp: "2026-01-01T00:00:00.000Z" };

describe("recentlyDeleted (#673)", () => {
  beforeEach(() => localStorage.clear());

  it("keeps a deleted conversation and its messages for the retention window", () => {
    const entry = stashDeletedConversation(conversation("c1"), [message], 1_000);
    expect(entry.expiresAt).toBe(1_000 + RECENTLY_DELETED_RETENTION_MS);
    const [listed] = listRecentlyDeleted(2_000);
    expect(listed.conversation.id).toBe("c1");
    expect(listed.messages).toEqual([message]);
  });

  it("purges entries once the retention window has passed", () => {
    stashDeletedConversation(conversation("c1"), [], 0);
    expect(listRecentlyDeleted(RECENTLY_DELETED_RETENTION_MS + 1)).toEqual([]);
    expect(localStorage.getItem(RECENTLY_DELETED_KEY)).toBeNull();
  });

  it("restores an entry only once and not after it expired", () => {
    stashDeletedConversation(conversation("c1"), [message], 0);
    stashDeletedConversation(conversation("c2"), [], 0);
    expect(takeRecentlyDeleted("c1", 10)?.conversation.id).toBe("c1");
    expect(takeRecentlyDeleted("c1", 10)).toBeNull();
    expect(takeRecentlyDeleted("c2", RECENTLY_DELETED_RETENTION_MS)).toBeNull();
  });

  it("caps the number of stored snapshots, dropping the oldest", () => {
    for (let i = 0; i < RECENTLY_DELETED_LIMIT + 3; i += 1) {
      stashDeletedConversation(conversation(`c${i}`), [], i);
    }
    const entries = listRecentlyDeleted(100);
    expect(entries).toHaveLength(RECENTLY_DELETED_LIMIT);
    expect(entries[0].conversation.id).toBe(`c${RECENTLY_DELETED_LIMIT + 2}`);
    expect(entries.some((entry) => entry.conversation.id === "c0")).toBe(false);
  });

  it("deleting the same conversation twice keeps one entry", () => {
    stashDeletedConversation(conversation("c1"), [], 0);
    stashDeletedConversation(conversation("c1"), [message], 5);
    const entries = listRecentlyDeleted(10);
    expect(entries).toHaveLength(1);
    expect(entries[0].deletedAt).toBe(5);
  });

  it("can permanently delete an entry before it expires", () => {
    stashDeletedConversation(conversation("c1"), [], 0);
    purgeRecentlyDeleted("c1");
    expect(listRecentlyDeleted(1)).toEqual([]);
  });

  it("ignores malformed storage", () => {
    localStorage.setItem(RECENTLY_DELETED_KEY, "{not json");
    expect(listRecentlyDeleted()).toEqual([]);
    localStorage.setItem(RECENTLY_DELETED_KEY, JSON.stringify([{ foo: 1 }]));
    expect(listRecentlyDeleted()).toEqual([]);
  });

  it("describes the time left before purge", () => {
    const hour = 60 * 60 * 1000;
    expect(formatTimeRemaining(3 * 24 * hour + 5, 0)).toBe("Expires in 3 days");
    expect(formatTimeRemaining(24 * hour, 0)).toBe("Expires in 1 day");
    expect(formatTimeRemaining(5 * hour, 0)).toBe("Expires in 5 hours");
    expect(formatTimeRemaining(10, 0)).toBe("Expires in under an hour");
    expect(formatTimeRemaining(0, 0)).toBe("Expired");
  });
});
