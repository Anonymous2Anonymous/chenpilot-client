import { beforeEach, describe, expect, it, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import { enableMapSet } from "immer";

enableMapSet();
import type { ChatMessage } from "@/types";

const queryAgent = vi.fn();
vi.mock("@/services/api", () => ({ default: { queryAgent: (...args: unknown[]) => queryAgent(...args) } }));

import reducer, {
  addMessage,
  continueResponse,
  regenerateLastResponse,
  sendMessage,
  setActiveResponseVersion,
  toolActivityUpdate,
} from "@/store/slices/chatSlice";
import { CONTINUE_PROMPT } from "@/utils/responseContinuation";

const makeStore = () =>
  configureStore({
    reducer: { chat: reducer, auth: (state = { user: { id: "user-1" } }) => state },
    middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }),
  });

const user = (id: string, content: string): ChatMessage => ({
  id,
  type: "user",
  content,
  timestamp: "2026-12-01T10:00:00.000Z",
});

const agent = (id: string, content: string, metadata: ChatMessage["metadata"] = {}): ChatMessage => ({
  id,
  type: "agent",
  content,
  timestamp: "2026-12-01T10:00:01.000Z",
  metadata,
});

beforeEach(() => {
  queryAgent.mockReset();
  localStorage.clear();
});

describe("response continuation (#677)", () => {
  it("marks a reply truncated only when the backend says so", async () => {
    const store = makeStore();
    queryAgent.mockResolvedValueOnce({ result: { success: true, data: "Part one", finishReason: "length" } });
    await store.dispatch(sendMessage("Explain Soroban fees"));
    const reply = store.getState().chat.messages.find((m) => m.type === "agent");
    expect(reply?.metadata?.truncated).toBe(true);

    queryAgent.mockResolvedValueOnce({ result: { success: true, data: "Complete answer" } });
    await store.dispatch(sendMessage("Explain trustlines"));
    const last = store.getState().chat.messages.filter((m) => m.type === "agent").at(-1);
    expect(last?.metadata?.truncated).toBeUndefined();
  });

  it("sends only the query once per message", async () => {
    const store = makeStore();
    queryAgent.mockResolvedValueOnce({ result: { success: true, data: "ok" } });
    await store.dispatch(sendMessage("What is my balance?"));
    expect(queryAgent).toHaveBeenCalledTimes(1);
  });

  it("continues without resending the prompt and appends to the same reply", async () => {
    const store = makeStore();
    store.dispatch(addMessage(user("u1", "Explain Soroban fees in detail")));
    store.dispatch(addMessage(agent("a1", "Fees have three parts:", { truncated: true, requestId: "req-1" })));
    queryAgent.mockResolvedValueOnce({ result: { success: true, data: "inclusion, resource and rent.", requestId: "req-2" } });

    await store.dispatch(continueResponse("a1"));

    const request = queryAgent.mock.calls[0][0];
    expect(request.query).toBe(CONTINUE_PROMPT);
    expect(request.query).not.toContain("Explain Soroban fees");
    expect(request.continuation).toEqual({ requestId: "req-1" });

    const { messages } = store.getState().chat;
    expect(messages).toHaveLength(2);
    expect(messages.filter((m) => m.type === "user")).toHaveLength(1);
    const reply = messages.find((m) => m.id === "a1")!;
    expect(reply.content).toBe("Fees have three parts: inclusion, resource and rent.");
    expect(reply.metadata?.truncated).toBeUndefined();
    expect(reply.metadata?.requestId).toBe("req-2");
  });

  it("keeps the reply unchanged when continuing fails", async () => {
    const store = makeStore();
    store.dispatch(addMessage(agent("a1", "Partial", { truncated: true, requestId: "req-1" })));
    queryAgent.mockResolvedValueOnce({ result: { success: false, data: "", error: "unavailable" } });

    await store.dispatch(continueResponse("a1"));

    const reply = store.getState().chat.messages[0];
    expect(reply.content).toBe("Partial");
    expect(reply.metadata?.truncated).toBe(true);
    expect(store.getState().chat.error).toBe("unavailable");
  });

  it("does not send anything for a reply that is not truncated", async () => {
    const store = makeStore();
    store.dispatch(addMessage(agent("a1", "Done", { requestId: "req-1" })));
    await store.dispatch(continueResponse("a1"));
    expect(queryAgent).not.toHaveBeenCalled();
  });
});

describe("response versions (#678)", () => {
  it("keeps earlier answers when regenerating and lets the user switch back", async () => {
    const store = makeStore();
    store.dispatch(addMessage(user("u1", "Summarize my portfolio")));
    store.dispatch(addMessage(agent("a1", "First answer", { success: true })));

    queryAgent.mockResolvedValueOnce({ result: { success: true, data: "Second answer" } });
    await store.dispatch(regenerateLastResponse());
    queryAgent.mockResolvedValueOnce({ result: { success: true, data: "Third answer" } });
    await store.dispatch(regenerateLastResponse());

    let reply = store.getState().chat.messages.find((m) => m.id === "a1")!;
    expect(reply.content).toBe("Third answer");
    expect(reply.metadata?.versions?.map((v) => v.content)).toEqual(["First answer", "Second answer", "Third answer"]);
    expect(reply.metadata?.activeVersion).toBe(2);
    // Still one prompt and one reply in the conversation
    expect(store.getState().chat.messages).toHaveLength(2);

    store.dispatch(setActiveResponseVersion({ messageId: "a1", index: 0 }));
    reply = store.getState().chat.messages.find((m) => m.id === "a1")!;
    expect(reply.content).toBe("First answer");
    expect(reply.metadata?.activeVersion).toBe(0);
  });

  it("passes the confirmation flag when a reviewed prompt is regenerated (#680)", async () => {
    const store = makeStore();
    store.dispatch(addMessage(user("u1", "Send 5 XLM to Ada")));
    store.dispatch(addMessage(agent("a1", "Prepared", { success: true })));
    queryAgent.mockResolvedValueOnce({ result: { success: true, data: "Prepared again" } });

    await store.dispatch(regenerateLastResponse({ actionConfirmed: true }));

    expect(queryAgent.mock.calls[0][0]).toMatchObject({ query: "Send 5 XLM to Ada", actionConfirmed: true });
  });
});

describe("confirmation flag on send (#680)", () => {
  it("sends actionConfirmed only when the user confirmed", async () => {
    const store = makeStore();
    queryAgent.mockResolvedValue({ result: { success: true, data: "ok" } });

    await store.dispatch(sendMessage({ query: "Send 5 XLM to Ada", actionConfirmed: true }));
    await store.dispatch(sendMessage("What is my balance?"));

    expect(queryAgent.mock.calls[0][0].actionConfirmed).toBe(true);
    expect(queryAgent.mock.calls[1][0]).not.toHaveProperty("actionConfirmed");
  });
});

describe("tool activity (#679)", () => {
  it("tracks categories for the in-flight request and clears them when it settles", async () => {
    const store = makeStore();
    let resolve: (value: unknown) => void = () => undefined;
    queryAgent.mockImplementationOnce(
      (_request: unknown, options: { onToolActivity?: (a: unknown) => void }) => {
        options.onToolActivity?.({ category: "wallet", status: "running" });
        return new Promise((r) => {
          resolve = r;
        });
      },
    );

    const pending = store.dispatch(sendMessage("What is my balance?"));
    expect(store.getState().chat.toolActivity?.items).toEqual([{ category: "wallet", status: "running" }]);

    // Events for another request are ignored
    store.dispatch(toolActivityUpdate({ requestId: "other", activity: { category: "defi", status: "running" } }));
    expect(store.getState().chat.toolActivity?.items).toHaveLength(1);

    resolve({ result: { success: true, data: "100 XLM" } });
    await pending;
    expect(store.getState().chat.toolActivity).toBeNull();
  });
});
