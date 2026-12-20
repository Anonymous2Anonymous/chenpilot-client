/**
 * Selection rules for comparing agent responses side by side (#675).
 * At most two responses are selected; picking a third replaces the oldest pick.
 */
export const MAX_COMPARED_RESPONSES = 2;

export const toggleComparisonSelection = (selected: string[], messageId: string): string[] => {
  if (selected.includes(messageId)) return selected.filter((id) => id !== messageId);
  return [...selected, messageId].slice(-MAX_COMPARED_RESPONSES);
};

/** Text shown for a response in the comparison view; structured content is shown as JSON. */
export const comparisonText = (content: unknown): string => {
  if (typeof content === "string") return content;
  if (content === null || content === undefined) return "";
  try {
    return JSON.stringify(content, null, 2);
  } catch {
    return String(content);
  }
};
