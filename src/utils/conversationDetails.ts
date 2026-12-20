/**
 * Conversation details: participants and roles (#671) and the activity timeline (#672).
 *
 * Backend data is untrusted: every participant and event is validated, text is length-capped,
 * unknown roles become `member`, and unknown event kinds are dropped. System events can arrive as
 * `Conversation.activity` entries or as system messages with `metadata.type === "conversation_event"`.
 * Both end up in the timeline, and the latter are kept out of the message list.
 */
import type {
  ChatMessage,
  Conversation,
  ConversationActivityEvent,
  ConversationActivityKind,
  ConversationParticipant,
  ConversationParticipantRole,
} from "@/types";

export const CONVERSATION_EVENT_MESSAGE_TYPE = "conversation_event";
const MAX_TEXT = 120;
const MAX_PARTICIPANTS = 100;
const MAX_EVENTS = 200;

export const PARTICIPANT_ROLE_LABELS: Record<ConversationParticipantRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
  agent: "AI agent",
};

const ROLES = Object.keys(PARTICIPANT_ROLE_LABELS) as ConversationParticipantRole[];
const KINDS: readonly ConversationActivityKind[] = [
  "created",
  "renamed",
  "participant_added",
  "participant_removed",
  "role_changed",
];
const ROLE_ORDER: Record<ConversationParticipantRole, number> = { owner: 0, admin: 1, member: 2, viewer: 3, agent: 4 };

const text = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean) return undefined;
  return clean.length > MAX_TEXT ? `${clean.slice(0, MAX_TEXT - 1)}…` : clean;
};

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

export const toParticipantRole = (value: unknown): ConversationParticipantRole =>
  ROLES.includes(value as ConversationParticipantRole) ? (value as ConversationParticipantRole) : "member";

export const roleLabel = (role: string | undefined): string =>
  ROLES.includes(role as ConversationParticipantRole)
    ? PARTICIPANT_ROLE_LABELS[role as ConversationParticipantRole]
    : text(role) ?? "Member";

/** Validate, de-duplicate (by id) and sort participants: owner first, agents last. */
export const sanitizeParticipants = (raw: unknown): ConversationParticipant[] => {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, ConversationParticipant>();
  for (const item of raw.slice(0, MAX_PARTICIPANTS)) {
    const entry = record(item);
    const id = text(entry?.id);
    if (!entry || !id || byId.has(id)) continue;
    const joinedAt = typeof entry.joinedAt === "string" && !Number.isNaN(Date.parse(entry.joinedAt)) ? entry.joinedAt : undefined;
    byId.set(id, {
      id,
      displayName: text(entry.displayName) ?? text(entry.name) ?? "Unknown participant",
      role: toParticipantRole(entry.role),
      ...(joinedAt ? { joinedAt } : {}),
    });
  }
  return [...byId.values()].sort(
    (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.displayName.localeCompare(b.displayName),
  );
};

/**
 * Participants to show. Without backend data the conversation is a one-to-one chat between the
 * signed-in user (owner) and the ChenPilot agent.
 */
export const resolveParticipants = (
  conversation: Pick<Conversation, "participants" | "userId"> | null | undefined,
  currentUser: { id?: string; name?: string } | null | undefined,
): ConversationParticipant[] => {
  const provided = sanitizeParticipants(conversation?.participants);
  if (provided.length > 0) return provided;
  return [
    { id: currentUser?.id ?? conversation?.userId ?? "me", displayName: text(currentUser?.name) ?? "You", role: "owner" },
    { id: "chenpilot-agent", displayName: "ChenPilot", role: "agent" },
  ];
};

const sanitizeEvent = (raw: unknown, fallbackId: string): ConversationActivityEvent | null => {
  const entry = record(raw);
  if (!entry || !KINDS.includes(entry.kind as ConversationActivityKind)) return null;
  const timestamp = typeof entry.timestamp === "string" && !Number.isNaN(Date.parse(entry.timestamp)) ? entry.timestamp : null;
  if (!timestamp) return null;
  const event: ConversationActivityEvent = {
    id: text(entry.id) ?? fallbackId,
    kind: entry.kind as ConversationActivityKind,
    timestamp,
  };
  for (const key of ["actorName", "subjectName", "from", "to"] as const) {
    const value = text(entry[key]);
    if (value) event[key] = value;
  }
  return event;
};

/** Validate backend activity entries; invalid ones are dropped. */
export const sanitizeActivity = (raw: unknown): ConversationActivityEvent[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_EVENTS)
    .map((item, index) => sanitizeEvent(item, `activity-${index}`))
    .filter((event): event is ConversationActivityEvent => event !== null);
};

/** A system message that carries a conversation event rather than message content. */
export const isConversationEventMessage = (message: ChatMessage): boolean =>
  message.type === "system" && message.metadata?.type === CONVERSATION_EVENT_MESSAGE_TYPE;

/** Messages to render in the transcript: conversation events are moved to the timeline. */
export const withoutConversationEvents = (messages: ChatMessage[]): ChatMessage[] =>
  messages.some(isConversationEventMessage) ? messages.filter((message) => !isConversationEventMessage(message)) : messages;

/** Merge conversation activity and event messages into one timeline, oldest first, de-duplicated by id. */
export const buildActivityTimeline = (
  conversation: Pick<Conversation, "activity" | "createdAt"> | null | undefined,
  messages: ChatMessage[],
): ConversationActivityEvent[] => {
  const events = new Map<string, ConversationActivityEvent>();
  for (const event of sanitizeActivity(conversation?.activity)) events.set(event.id, event);
  for (const message of messages) {
    if (!isConversationEventMessage(message)) continue;
    const event = sanitizeEvent(
      { timestamp: message.timestamp, id: message.id, ...message.metadata?.rawData },
      message.id,
    );
    if (event && !events.has(event.id)) events.set(event.id, event);
  }
  if (conversation?.createdAt && ![...events.values()].some((event) => event.kind === "created")) {
    const created = sanitizeEvent({ id: "created", kind: "created", timestamp: conversation.createdAt }, "created");
    if (created) events.set(created.id, created);
  }
  return [...events.values()].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
};

/** Plain-language sentence for an event, e.g. `Ada renamed the conversation to "Q3 budget"`. */
export const describeActivityEvent = (event: ConversationActivityEvent): string => {
  const actor = event.actorName ?? "Someone";
  const subject = event.subjectName ?? "a participant";
  switch (event.kind) {
    case "created":
      return event.actorName ? `${event.actorName} started the conversation` : "Conversation started";
    case "renamed":
      return event.to
        ? `${actor} renamed the conversation${event.from ? ` from "${event.from}"` : ""} to "${event.to}"`
        : `${actor} renamed the conversation`;
    case "participant_added":
      return event.actorName ? `${event.actorName} added ${subject}` : `${subject} joined`;
    case "participant_removed":
      return event.actorName ? `${event.actorName} removed ${subject}` : `${subject} left`;
    case "role_changed":
      return `${actor} changed ${subject}'s role${event.from ? ` from ${roleLabel(event.from)}` : ""} to ${roleLabel(event.to)}`;
  }
};
