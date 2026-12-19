/**
 * Response-version history (#678).
 *
 * Regenerating an answer keeps the earlier answers on the same agent message instead of
 * overwriting them. Each version is a snapshot of what was shown; the message's own content
 * and metadata always mirror the active version, so the rest of the UI needs no changes.
 */
import type { ChatMessage, ExecutionTrace, SourceReference } from "@/types";

/** Oldest versions beyond this are dropped so stored history stays small. */
export const MAX_RESPONSE_VERSIONS = 10;

export interface ResponseVersion {
  content: string;
  createdAt: string;
  success?: boolean;
  error?: string;
  sources?: SourceReference[];
  executionTrace?: ExecutionTrace;
  truncated?: boolean;
  requestId?: string;
}

type Metadata = NonNullable<ChatMessage["metadata"]>;

/** Snapshot of what the message shows right now. */
export const snapshotVersion = (message: ChatMessage): ResponseVersion => ({
  content: message.content,
  createdAt: message.timestamp,
  success: message.metadata?.success,
  error: message.metadata?.error,
  sources: message.metadata?.sources,
  executionTrace: message.metadata?.executionTrace,
  truncated: message.metadata?.truncated,
  requestId: message.metadata?.requestId,
});

/** Versions stored on the message; a message that was never regenerated has one implicit version. */
export const getResponseVersions = (message: ChatMessage): ResponseVersion[] =>
  message.metadata?.versions?.length ? message.metadata.versions : [snapshotVersion(message)];

export const getActiveVersionIndex = (message: ChatMessage): number => {
  const versions = getResponseVersions(message);
  const index = message.metadata?.activeVersion ?? versions.length - 1;
  return Math.min(Math.max(index, 0), versions.length - 1);
};

const fieldsFor = (version: ResponseVersion): Partial<Metadata> => ({
  success: version.success,
  error: version.error,
  sources: version.sources,
  executionTrace: version.executionTrace,
  truncated: version.truncated,
  requestId: version.requestId,
});

/**
 * Add a regenerated answer as a new version and make it active. The current content is kept
 * as a version first, so the original answer is never lost. Returns the updated message.
 */
export const addResponseVersion = (message: ChatMessage, next: ResponseVersion): ChatMessage => {
  const existing = message.metadata?.versions?.length
    ? syncActiveVersion(message).metadata!.versions!
    : [snapshotVersion(message)];
  const versions = [...existing, next].slice(-MAX_RESPONSE_VERSIONS);
  return {
    ...message,
    content: next.content,
    metadata: {
      ...message.metadata,
      ...fieldsFor(next),
      status: "success",
      versions,
      activeVersion: versions.length - 1,
    },
  };
};

/** Show another stored version. Out-of-range indexes leave the message unchanged. */
export const selectResponseVersion = (message: ChatMessage, index: number): ChatMessage => {
  const versions = message.metadata?.versions;
  if (!versions || index < 0 || index >= versions.length) return message;
  const version = versions[index];
  return {
    ...message,
    content: version.content,
    metadata: { ...message.metadata, ...fieldsFor(version), activeVersion: index },
  };
};

/**
 * Copy the message's current content back into its active version. Used after the shown
 * answer changes in place (for example when it is continued, #677) so switching away and
 * back does not lose the change.
 */
export const syncActiveVersion = (message: ChatMessage): ChatMessage => {
  const versions = message.metadata?.versions;
  if (!versions?.length) return message;
  const index = getActiveVersionIndex(message);
  const updated = versions.slice();
  updated[index] = { ...snapshotVersion(message), createdAt: versions[index].createdAt };
  return { ...message, metadata: { ...message.metadata, versions: updated, activeVersion: index } };
};
