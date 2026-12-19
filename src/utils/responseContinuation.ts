/**
 * Response continuation (#677).
 *
 * A reply is "visibly truncated" only when the backend says so: `truncated: true`, or a
 * `finishReason`/`stopReason` that means the output limit was hit. The client never guesses
 * from the text itself. Continuing sends a short continuation request that references the
 * truncated reply's request id; the user's original prompt is not resent and no new user
 * message is added to the conversation.
 */
import type { AgentQueryResponse } from "@/types/agent";

/** Finish reasons that mean the reply stopped because it hit an output limit. */
const TRUNCATED_FINISH_REASONS = new Set(["length", "max_tokens", "max_output_tokens", "truncated"]);

/** Instruction sent instead of the original prompt when continuing a reply. */
export const CONTINUE_PROMPT = "Continue your previous response from exactly where it stopped.";

/** Whether the backend reported that this reply was cut off by an output limit. */
export const isTruncatedResult = (result: AgentQueryResponse["result"] | undefined | null): boolean => {
  if (!result || result.success === false) return false;
  if (result.truncated === true) return true;
  const reason = result.finishReason ?? result.stopReason;
  return typeof reason === "string" && TRUNCATED_FINISH_REASONS.has(reason.toLowerCase());
};

/**
 * Join a continuation onto the text shown so far. Adds a space only when neither side has
 * whitespace at the join, so words are not glued together and existing spacing is kept.
 */
export const appendContinuation = (previous: string, continuation: string): string => {
  if (!continuation) return previous;
  if (!previous) return continuation;
  const needsSpace = !/\s$/.test(previous) && !/^\s/.test(continuation) && !/^[.,;:!?)\]}]/.test(continuation);
  return needsSpace ? `${previous} ${continuation}` : `${previous}${continuation}`;
};
