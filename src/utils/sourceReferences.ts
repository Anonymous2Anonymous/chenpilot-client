/**
 * Validation for backend-provided citations on agent answers (#674).
 *
 * Citations are untrusted input. Each one is reduced to a plain `SourceReference`:
 * - only http(s) URLs are linkable (mailto:, javascript:, data:, relative and in-page links are
 *   rejected; the check reuses the Markdown safe-link policy from #263);
 * - a source without a usable URL, or that the backend marks unavailable, is kept but shown as
 *   "unavailable" so the user knows a citation existed;
 * - titles and snippets are trimmed and length-capped; entries are de-duplicated by URL/title;
 * - at most `MAX_SOURCE_REFERENCES` are kept.
 * Nothing is fetched: the client never checks whether a URL is reachable.
 */
import type { SourceReference } from "@/types";
import { sanitizeLinkUrl } from "@/utils/markdownPolicy";

export const MAX_SOURCE_REFERENCES = 10;
const MAX_TITLE_LENGTH = 120;
const MAX_SNIPPET_LENGTH = 280;

type RawSource = Record<string, unknown>;

const isRecord = (value: unknown): value is RawSource =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown, max: number): string | undefined => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return undefined;
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
};

/** Return the URL if it is a safe http(s) link, otherwise null. */
export const safeSourceUrl = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const sanitized = sanitizeLinkUrl(value);
  if (!sanitized || !/^https?:/i.test(sanitized.trim())) return null;
  try {
    const parsed = new URL(sanitized.trim());
    return parsed.hostname ? parsed.toString() : null;
  } catch {
    return null;
  }
};

/** Hostname shown next to a source, e.g. "docs.stellar.org". */
export const sourceHostname = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

const fromRaw = (raw: unknown, index: number): SourceReference | null => {
  // A bare string is treated as a URL
  const record: RawSource = typeof raw === "string" ? { url: raw } : isRecord(raw) ? raw : {};
  if (!isRecord(raw) && typeof raw !== "string") return null;

  const rawUrl = record.url ?? record.href ?? record.link;
  const url = safeSourceUrl(rawUrl);
  const title =
    text(record.title, MAX_TITLE_LENGTH) ??
    text(record.name, MAX_TITLE_LENGTH) ??
    (url ? sourceHostname(url) : undefined);
  if (!title && !url) return null;

  const markedUnavailable = record.available === false || record.status === "unavailable";
  const available = Boolean(url) && !markedUnavailable;
  let unavailableReason: string | undefined;
  if (!available) {
    unavailableReason =
      text(record.unavailableReason ?? record.reason, MAX_SNIPPET_LENGTH) ??
      (markedUnavailable
        ? "The source is no longer available."
        : rawUrl
          ? "The link was blocked because it is not a safe web address."
          : "No link was provided for this source.");
  }

  const id = text(record.id, 64) ?? `source-${index + 1}`;
  return {
    id,
    title: title ?? "Untitled source",
    url: available ? url : null,
    snippet: text(record.snippet ?? record.excerpt ?? record.quote, MAX_SNIPPET_LENGTH),
    status: available ? "available" : "unavailable",
    ...(unavailableReason ? { unavailableReason } : {}),
  };
};

/** Validate and normalize untrusted citations. Returns [] for anything that is not a list. */
export const normalizeSourceReferences = (raw: unknown): SourceReference[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: SourceReference[] = [];
  raw.forEach((item, index) => {
    if (result.length >= MAX_SOURCE_REFERENCES) return;
    const source = fromRaw(item, index);
    if (!source) return;
    const key = source.url ?? `title:${source.title.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.push(source);
  });
  return result;
};
