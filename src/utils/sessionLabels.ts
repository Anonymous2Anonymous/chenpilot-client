const MAX_SESSION_LABEL_LENGTH = 40;

export function readTrustedSessionLabels(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem("trusted_session_labels") ?? "{}");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

export function saveTrustedSessionLabel(sessionId: string, label: string): Record<string, string> {
  const labels = readTrustedSessionLabels();
  const normalized = label.trim().slice(0, MAX_SESSION_LABEL_LENGTH);
  if (normalized) labels[sessionId] = normalized;
  else delete labels[sessionId];

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("trusted_session_labels", JSON.stringify(labels));
    } catch {
      // A local label should never interrupt session management.
    }
  }
  return labels;
}
