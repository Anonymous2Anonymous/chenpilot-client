import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@/types";
import { appendContinuation, isTruncatedResult } from "./responseContinuation";
import {
  MAX_RESPONSE_VERSIONS,
  addResponseVersion,
  getActiveVersionIndex,
  getResponseVersions,
  selectResponseVersion,
  syncActiveVersion,
} from "./responseVersions";
import { mergeToolActivity, normalizeToolActivity, toolActivityLabel } from "./toolActivity";
import { detectConsequentialActions, requiresActionConfirmation } from "./actionConfirmation";

const reply = (content: string, metadata: ChatMessage["metadata"] = {}): ChatMessage => ({
  id: "a1",
  type: "agent",
  content,
  timestamp: "2026-12-01T10:00:00.000Z",
  metadata,
});

describe("isTruncatedResult (#677)", () => {
  it("trusts only backend signals", () => {
    expect(isTruncatedResult({ success: true, data: "x", truncated: true })).toBe(true);
    expect(isTruncatedResult({ success: true, data: "x", finishReason: "length" })).toBe(true);
    expect(isTruncatedResult({ success: true, data: "x", stopReason: "MAX_TOKENS" })).toBe(true);
    expect(isTruncatedResult({ success: true, data: "x", finishReason: "stop" })).toBe(false);
    expect(isTruncatedResult({ success: true, data: "A sentence that ends abruptly and" })).toBe(false);
    expect(isTruncatedResult({ success: false, data: "x", truncated: true })).toBe(false);
    expect(isTruncatedResult(undefined)).toBe(false);
  });
});

describe("appendContinuation (#677)", () => {
  it("joins text without gluing words or doubling spaces", () => {
    expect(appendContinuation("Fees have", "three parts")).toBe("Fees have three parts");
    expect(appendContinuation("Fees have ", "three parts")).toBe("Fees have three parts");
    expect(appendContinuation("Line one\n", "- item")).toBe("Line one\n- item");
    expect(appendContinuation("It ends", ".")).toBe("It ends.");
    expect(appendContinuation("", "start")).toBe("start");
    expect(appendContinuation("kept", "")).toBe("kept");
  });
});

describe("response versions (#678)", () => {
  it("treats an unregenerated reply as a single version", () => {
    const message = reply("Only answer");
    expect(getResponseVersions(message)).toHaveLength(1);
    expect(getActiveVersionIndex(message)).toBe(0);
  });

  it("keeps the original when adding a version and switches between them", () => {
    const first = reply("First", { success: true, sources: [] });
    const second = addResponseVersion(first, { content: "Second", createdAt: "2026-12-01T11:00:00.000Z", success: true });
    expect(second.content).toBe("Second");
    expect(second.metadata?.versions?.map((v) => v.content)).toEqual(["First", "Second"]);
    expect(second.metadata?.activeVersion).toBe(1);

    const back = selectResponseVersion(second, 0);
    expect(back.content).toBe("First");
    expect(back.metadata?.activeVersion).toBe(0);
    expect(selectResponseVersion(second, 5)).toBe(second);
  });

  it("caps stored versions", () => {
    let message = reply("v0");
    for (let i = 1; i <= MAX_RESPONSE_VERSIONS + 3; i += 1) {
      message = addResponseVersion(message, { content: `v${i}`, createdAt: "2026-12-01T11:00:00.000Z" });
    }
    expect(message.metadata?.versions).toHaveLength(MAX_RESPONSE_VERSIONS);
    expect(message.metadata?.versions?.at(-1)?.content).toBe(`v${MAX_RESPONSE_VERSIONS + 3}`);
    expect(message.metadata?.activeVersion).toBe(MAX_RESPONSE_VERSIONS - 1);
  });

  it("keeps in-place edits to the active version, such as a continuation", () => {
    const two = addResponseVersion(reply("First"), { content: "Second", createdAt: "2026-12-01T11:00:00.000Z" });
    const continued = syncActiveVersion({ ...two, content: "Second, continued" });
    expect(continued.metadata?.versions?.[1].content).toBe("Second, continued");
    expect(selectResponseVersion(selectResponseVersion(continued, 0), 1).content).toBe("Second, continued");
  });
});

describe("tool activity (#679)", () => {
  it("never keeps tool names, arguments or results", () => {
    const item = normalizeToolActivity({
      category: "payments",
      status: "started",
      name: "send_payment",
      args: { destination: "GABC", secret: "SXXXX" },
      result: { hash: "abc" },
    });
    expect(item).toEqual({ category: "payments", status: "running" });
    expect(JSON.stringify(item)).not.toMatch(/send_payment|GABC|SXXXX|abc/);
  });

  it("rejects unsupported categories and malformed input", () => {
    expect(normalizeToolActivity({ category: "filesystem", status: "running" })).toBeNull();
    expect(normalizeToolActivity({ category: "toString", status: "running" })).toBeNull();
    expect(normalizeToolActivity({ category: "wallet" })).toBeNull();
    expect(normalizeToolActivity("wallet")).toBeNull();
    expect(normalizeToolActivity(null)).toBeNull();
  });

  it("keeps one row per category with the latest status", () => {
    let items = mergeToolActivity([], { category: "wallet", status: "running" });
    items = mergeToolActivity(items, { category: "market_data", status: "running" });
    items = mergeToolActivity(items, { category: "wallet", status: "completed" });
    expect(items).toEqual([
      { category: "wallet", status: "completed" },
      { category: "market_data", status: "running" },
    ]);
    expect(toolActivityLabel(items[0])).toBe("Checking wallet balances — done");
    expect(toolActivityLabel(items[1])).toBe("Fetching market data…");
  });
});

describe("consequential action detection (#680)", () => {
  it.each([
    ["Send 10 XLM to GABC", "payment"],
    ["transfer 5 USDC to Ada", "payment"],
    ["Swap 10 XLM for USDC", "trade"],
    ["deposit 100 USDC into the vault", "defi"],
    ["add liquidity to the XLM/USDC pool", "defi"],
    ["deploy my token contract", "contract"],
    ["Add Ada as a new contact", "contacts"],
    ["remove the USDC trustline", "trustline"],
    ["change my account email", "account"],
    ["[Using swap tool] buy 3 AQUA", "trade"],
  ])("gates %s", (query, category) => {
    expect(detectConsequentialActions(query).map((action) => action.category)).toContain(category);
  });

  it.each([
    "What is my XLM balance?",
    "Show my recent transactions",
    "What is the USDC exchange rate?",
    "Explain how trustlines work",
    "List my contacts",
    "",
  ])("does not gate read-only request %s", (query) => {
    expect(requiresActionConfirmation(query)).toBe(false);
  });

  it("lists every kind of change a request could make", () => {
    expect(detectConsequentialActions("Swap XLM for USDC and send it to Ada").map((a) => a.category)).toEqual([
      "payment",
      "trade",
    ]);
  });
});
