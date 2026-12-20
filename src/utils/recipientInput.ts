// Characters that commonly ride along with a pasted address: whitespace
// (including non-breaking space), zero-width characters, the byte-order mark
// and bidirectional marks.
const SURROUNDING_JUNK = /^[\s\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]+|[\s\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]+$/g;

/**
 * Removes invisible characters and whitespace around a pasted recipient (#488).
 * Nothing inside the value is changed, so an address that is wrong in the
 * middle still fails validation instead of being silently altered.
 */
export function trimRecipientInput(raw: string): string {
  return raw.replace(SURROUNDING_JUNK, '');
}
