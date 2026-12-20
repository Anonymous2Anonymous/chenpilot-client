"use client";

import React, { useEffect, useRef, useState } from "react";
import { Send, Mic, Square, Sun, Info } from "lucide-react";
import toast from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  addMessage as reduxAddMessage,
  addPendingMessage,
  queueMessage,
  sendMessage,
  updateMessage,
  regenerateLastResponse,
  continueResponse,
  setActiveResponseVersion,
} from "@/store/slices/chatSlice";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { AgentToolsMenu } from "@/components/chat/AgentToolsMenu";
import { ChatDraftComposer } from "@/components/chat/ChatDraftComposer";
import AgentMessage from "@/components/chat/AgentMessage";
import UserMessage from "@/components/chat/UserMessage";
import { OfflineIndicator } from "@/components/chat/OfflineIndicator";
import { TagWidget } from "@/components/chat/TagWidget";
import { ResponseComparison } from "@/components/chat/ResponseComparison";
import { ResponseStyleControl } from "@/components/chat/ResponseStyleControl";
import { ConversationDetailsPanel } from "@/components/chat/ConversationDetailsPanel";
import {
  buildActivityTimeline,
  resolveParticipants,
  withoutConversationEvents,
} from "@/utils/conversationDetails";
import {
  getConversationNotificationLevel,
  setConversationNotificationLevel,
  type ConversationNotificationLevel,
} from "@/utils/conversationNotifications";
import { toggleComparisonSelection } from "@/utils/responseComparison";
import {
  DEFAULT_RESPONSE_STYLE,
  getResponseStyle,
  setResponseStyle as persistResponseStyle,
  type ResponseStyle,
} from "@/utils/responseStyle";
import { ToolActivitySummary } from "@/components/chat/ToolActivitySummary";
import { ActionConfirmationDialog, type PendingAgentAction } from "@/components/chat/ActionConfirmationDialog";
import { detectConsequentialActions } from "@/utils/actionConfirmation";
import type { ChatMessage } from "@/types";
import { isMessageWithinEditWindow } from "@/utils/messageEditing";

export default function ChatEngine() {
  const dispatch = useAppDispatch();
  const prefersReducedMotion = useReducedMotion();
  const { processQueue } = useOfflineQueue();
  const { user } = useAppSelector((state) => state.auth);
  const {
    messages,
    isLoading: isChatLoading,
    isTyping,
    isOnline,
    pendingMessages,
    streamingResponse,
    currentConversation,
    toolActivity,
    continuingMessageId,
  } = useAppSelector((state) => state.chat);
  const isBusy = isChatLoading || isTyping;
  // Request waiting for the user's review before it is sent (#680)
  const [pendingAction, setPendingAction] = useState<PendingAgentAction | null>(null);

  const [inputValue, setInputValue] = useState("");
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  // Agent responses picked for side-by-side comparison (#675)
  const [comparisonIds, setComparisonIds] = useState<string[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  // Response style for the open conversation (#676)
  const conversationId = currentConversation?.id ?? null;
  const [responseStyle, setResponseStyleState] = useState<ResponseStyle>(DEFAULT_RESPONSE_STYLE);
  // Conversation details: participants (#671), activity (#672), notification level (#670)
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [notificationLevel, setNotificationLevelState] = useState<ConversationNotificationLevel>("default");
  // System events (renames, membership changes) go to the activity timeline, not the transcript (#672)
  const transcriptMessages = withoutConversationEvents(messages);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    status: voiceStatus,
    elapsedSeconds,
    recording,
    isSupported: isVoiceSupported,
    maxDurationSeconds,
    durationLimitReached,
    startRecording,
    stopRecording,
    reset: resetRecorder,
  } = useVoiceRecorder();

  const isVoiceRecording = voiceStatus === "recording";
  const isVoicePreview = voiceStatus === "stopped";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [messages, isTyping, prefersReducedMotion]);

  useEffect(() => {
    void processQueue();
  }, [processQueue]);

  // Each conversation keeps its own style and comparison selection
  useEffect(() => {
    setResponseStyleState(getResponseStyle(conversationId));
    setNotificationLevelState(getConversationNotificationLevel(conversationId));
    setDetailsOpen(false);
    setComparisonIds([]);
    setComparisonOpen(false);
  }, [conversationId]);

  const handleResponseStyleChange = (style: ResponseStyle) => {
    setResponseStyleState(style);
    if (conversationId) persistResponseStyle(conversationId, style);
  };

  const handleNotificationLevelChange = (level: ConversationNotificationLevel) => {
    setNotificationLevelState(level);
    if (conversationId) setConversationNotificationLevel(conversationId, level);
  };

  const handleToggleCompare = (messageId: string) => {
    setComparisonIds((selected) => toggleComparisonSelection(selected, messageId));
  };

  const comparedResponses = comparisonIds
    .map((id) => messages.find((message) => message.id === id))
    .filter((message): message is ChatMessage => Boolean(message));

  const handleSendMessage = async (actionConfirmed = false) => {
    const trimmed = inputValue.trim();
    if (!trimmed || isChatLoading || isTyping) {
      return;
    }

    const messageText = selectedTool ? `[Using ${selectedTool} tool] ${trimmed}` : trimmed;

    // Requests that may change account or app state are reviewed first; the input is kept (#680)
    if (!actionConfirmed) {
      const actions = detectConsequentialActions(messageText);
      if (actions.length > 0) {
        setPendingAction({ request: messageText, actions, kind: "send" });
        return;
      }
    }
    setInputValue("");

    try {
      if (!isOnline) {
        const msgId = `offline_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const optimisticMessage: ChatMessage = {
          id: msgId,
          type: "user",
          content: trimmed,
          timestamp: new Date().toISOString(),
          metadata: { delivery: "queued", status: "pending", optimisticId: msgId, tempId: msgId },
        };
        dispatch(queueMessage({ id: msgId, query: messageText }));
        dispatch(reduxAddMessage(optimisticMessage));
        dispatch(addPendingMessage(msgId));
        toast("You are offline. The message is queued.");
        return;
      }

      await dispatch(
        sendMessage(actionConfirmed ? { query: messageText, actionConfirmed: true } : messageText),
      ).unwrap();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to send message";
      toast.error(message);
    }
  };

  // Regenerate the latest reply; a state-changing prompt is reviewed again first (#680)
  const latestAgentId = [...messages].reverse().find((message) => message.type === "agent")?.id ?? null;
  const handleRegenerate = () => {
    if (isBusy || !latestAgentId) return;
    const agentIndex = messages.findIndex((message) => message.id === latestAgentId);
    const prompt = [...messages.slice(0, agentIndex)].reverse().find((message) => message.type === "user");
    const actions = prompt ? detectConsequentialActions(String(prompt.content)) : [];
    if (prompt && actions.length > 0) {
      setPendingAction({ request: String(prompt.content), actions, kind: "regenerate" });
      return;
    }
    void dispatch(regenerateLastResponse());
  };

  const handleConfirmAction = () => {
    const pending = pendingAction;
    setPendingAction(null);
    if (!pending) return;
    if (pending.kind === "regenerate") {
      void dispatch(regenerateLastResponse({ actionConfirmed: true }));
    } else {
      void handleSendMessage(true);
    }
  };

  // Continue a reply the backend reported as truncated, without resending the prompt (#677)
  const handleContinue = (messageId: string) => {
    void dispatch(continueResponse(messageId))
      .unwrap()
      .catch((error: unknown) => {
        // Skipped because another request is running, or nothing to continue: no error to show
        if ((error as { name?: string })?.name === "ConditionError") return;
        if (typeof error === "string" && ["not continuable", "ABORT_ERR"].includes(error)) return;
        toast.error(typeof error === "string" ? error : "Could not continue the response");
      });
  };

  const handleSelectVersion = (messageId: string, index: number) => {
    dispatch(setActiveResponseVersion({ messageId, index }));
  };

  const handleEditMessage = (messageId: string, newContent: string) => {
    const message = messages.find((item) => item.id === messageId);
    if (!message || message.type !== "user" || !isMessageWithinEditWindow(message)) {
      toast.error("Messages can only be edited within 15 minutes of sending.");
      return;
    }
    dispatch(updateMessage({
      id: messageId,
      updates: { content: newContent, editedAt: new Date().toISOString() },
    }));
    toast.success("Message updated locally");
  };

  const copyToClipboard = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const handleMicClick = () => {
    if (inputValue.trim()) {
      void handleSendMessage();
      return;
    }
    if (isVoiceSupported) {
      if (isVoiceRecording) {
        stopRecording();
      } else {
        void startRecording().catch((error: unknown) => {
          const message = error instanceof Error ? error.message : "Could not start recording.";
          toast.error(message);
        });
      }
    } else {
      toast.error("Voice recording is not supported in this browser.");
    }
  };

  const renderInput = (isSticky = false) => (
    <div className={`w-full ${isSticky ? "max-w-4xl mx-auto px-4 py-6" : "max-w-3xl mb-8"}`}>
      <div className="relative rounded-2xl border border-gray-800/50 bg-[#1A1A2E] p-6 shadow-xl">
        <ChatDraftComposer
          inputRef={inputRef}
          conversationId={currentConversation?.id ?? null}
          value={inputValue}
          onChange={setInputValue}
          onEnter={() => void handleSendMessage()}
          disabled={isVoiceRecording}
          placeholder={isVoiceRecording ? "Listening..." : "Ask ChenPilot..."}
        />

        {isVoiceRecording && (
          <div className="absolute right-6 top-6 flex items-center gap-2 text-red-400">
            <span className="text-xs font-mono">{elapsedSeconds}s</span>
          </div>
        )}

        {isVoicePreview && recording && (
          <div className="mb-4 rounded-lg border border-purple-500/30 bg-purple-500/10 p-3 text-sm text-purple-100">
            <div className="font-medium">Voice preview</div>
            {durationLimitReached && (
              <div role="status" className="mt-1 text-amber-300">
                Maximum duration of {maxDurationSeconds} seconds reached — recording stopped automatically.
              </div>
            )}
            <div className="mt-1 text-purple-200">{recording.transcript || "Voice message ready"}</div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => inputValue.trim() && void handleSendMessage()}
                className="rounded bg-purple-600 px-3 py-1.5 text-white hover:bg-purple-500"
              >
                Send
              </button>
              <button
                type="button"
                onClick={resetRecorder}
                className="rounded border border-white/20 px-3 py-1.5 text-gray-200 hover:bg-white/5"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <AgentToolsMenu selectedTool={selectedTool} onSelect={setSelectedTool} />
            <TagWidget />
            {conversationId && (
              <ResponseStyleControl value={responseStyle} onChange={handleResponseStyleChange} />
            )}
            {conversationId && (
              <button
                type="button"
                aria-expanded={detailsOpen}
                aria-label="Conversation details"
                onClick={() => setDetailsOpen((open) => !open)}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
                  detailsOpen ? "bg-purple-600/20 text-purple-200" : "text-gray-400 hover:text-white"
                }`}
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Details{notificationLevel === "muted" ? " · Muted" : notificationLevel === "priority" ? " · Priority" : ""}</span>
              </button>
            )}
            {isVoiceSupported && !isVoiceRecording && !isVoicePreview && (
              <span className="text-xs text-gray-500" data-testid="voice-duration-hint">
                Voice messages up to {maxDurationSeconds}s
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (inputValue.trim()) {
                void handleSendMessage();
                return;
              }
              if (isVoiceSupported) {
                if (isVoiceRecording) stopRecording();
                else void startRecording();
              } else {
                toast.error("Voice recording is not supported in this browser.");
              }
            }}
            disabled={isChatLoading || isTyping}
            className={`rounded-lg p-3 transition-colors ${
              isVoiceRecording
                ? "bg-red-500/20 text-red-400 hover:bg-red-500/30"
                : inputValue.trim()
                  ? "bg-purple-600 text-white hover:bg-purple-700"
                  : "text-gray-400 hover:bg-gray-800/50 hover:text-white"
            }`}
            aria-label={isVoiceRecording ? "Stop recording" : inputValue.trim() ? "Send message" : "Record voice message"}
            title={
              isVoiceRecording
                ? `Stop recording (max ${maxDurationSeconds}s)`
                : inputValue.trim()
                  ? "Send message"
                  : `Record voice message (max ${maxDurationSeconds}s)`
            }
          >
            {isVoiceRecording ? (
              <Square aria-hidden="true" className="h-6 w-6" />
            ) : inputValue.trim() ? (
              <Send aria-hidden="true" className="h-6 w-6" />
            ) : (
              <Mic aria-hidden="true" className="h-6 w-6" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-[#0F0F23] text-white overflow-hidden relative">
      <OfflineIndicator />
      <div className="flex-1 overflow-y-auto">
        {detailsOpen && currentConversation && (
          <div className="mx-auto max-w-4xl px-4 pt-4">
            <ConversationDetailsPanel
              title={currentConversation.title || "New Chat"}
              participants={resolveParticipants(currentConversation, user)}
              activity={buildActivityTimeline(currentConversation, messages)}
              currentUserId={user?.id}
              notificationLevel={notificationLevel}
              onNotificationLevelChange={handleNotificationLevelChange}
              onClose={() => setDetailsOpen(false)}
            />
          </div>
        )}
        {transcriptMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8">
            <div className="text-center mb-8">
              <div className="flex items-center justify-center mb-4">
                <Sun className="h-8 w-8 text-orange-400 mr-3" />
                <h2 className="text-2xl font-light text-white">
                  Happy {new Date().toLocaleDateString("en-US", { weekday: "long" })}, {user?.name || "User"}
                </h2>
              </div>
              <p className="text-lg text-gray-400">What can we do today?</p>
            </div>
            {renderInput(false)}
          </div>
        ) : (
          <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
            {transcriptMessages.map((message) => (
              <div key={message.id} className={`flex ${message.type === "user" ? "justify-end" : "justify-start"}`}>
                {message.type === "user" ? (
                  <UserMessage message={message} onCopy={copyToClipboard} onEdit={handleEditMessage} />
                ) : (
                  <div className="max-w-2xl w-full">
                    <AgentMessage
                      message={message}
                      onCopy={copyToClipboard}
                      selectedForComparison={comparisonIds.includes(message.id)}
                      onToggleCompare={handleToggleCompare}
                      onRegenerate={handleRegenerate}
                      canRegenerate={message.id === latestAgentId && !isBusy}
                      onContinue={handleContinue}
                      isContinuing={continuingMessageId === message.id}
                      isBusy={isBusy}
                      onSelectVersion={handleSelectVersion}
                    />
                  </div>
                )}
              </div>
            ))}

            {comparisonIds.length > 0 && (
              <div
                role="status"
                className="sticky top-2 z-10 mx-auto flex w-fit items-center gap-3 rounded-full border border-purple-500/30 bg-gray-900/90 px-4 py-2 text-xs text-gray-200"
              >
                <span>
                  {comparedResponses.length === 2
                    ? "2 responses selected"
                    : "Select one more response to compare"}
                </span>
                <button
                  type="button"
                  disabled={comparedResponses.length !== 2}
                  onClick={() => setComparisonOpen(true)}
                  className="font-medium text-purple-300 hover:text-purple-200 disabled:opacity-40"
                >
                  Compare
                </button>
                <button type="button" onClick={() => setComparisonIds([])} className="text-gray-400 hover:text-white">
                  Clear
                </button>
              </div>
            )}

            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-gray-900/80 backdrop-blur-sm border border-gray-800 rounded-2xl px-6 py-4 shadow-lg">
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-1">
                      <div className={`w-2 h-2 bg-purple-400 rounded-full ${prefersReducedMotion ? "" : "animate-bounce"}`} />
                      <div className={`w-2 h-2 bg-pink-400 rounded-full ${prefersReducedMotion ? "" : "animate-bounce"}`} style={{ animationDelay: "0.1s" }} />
                      <div className={`w-2 h-2 bg-purple-400 rounded-full ${prefersReducedMotion ? "" : "animate-bounce"}`} style={{ animationDelay: "0.2s" }} />
                    </div>
                    <span className="text-sm text-gray-400">ChenPilot is thinking...</span>
                  </div>
                  {/* Supported tool categories only; no tool names or payloads (#679) */}
                  <ToolActivitySummary items={toolActivity?.items ?? []} reducedMotion={prefersReducedMotion} />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <ActionConfirmationDialog
        pending={pendingAction}
        onConfirm={handleConfirmAction}
        onCancel={() => {
          setPendingAction(null);
          inputRef.current?.focus();
        }}
      />

      <ResponseComparison
        responses={
          comparisonOpen && comparedResponses.length === 2
            ? [comparedResponses[0], comparedResponses[1]]
            : null
        }
        onClose={() => setComparisonOpen(false)}
        onClearSelection={() => {
          setComparisonOpen(false);
          setComparisonIds([]);
        }}
      />

      {transcriptMessages.length > 0 && (
        <div className="relative z-10 border-t border-gray-800/50 bg-[#0F0F23]/80 backdrop-blur-xl">
          {renderInput(true)}
        </div>
      )}
    </div>
  );
}
