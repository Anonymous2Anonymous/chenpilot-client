"use client";

import React, { useId } from "react";
import { ExternalLink, FileX } from "lucide-react";
import type { SourceReference } from "@/types";
import { EXTERNAL_LINK_REL } from "@/utils/markdownPolicy";
import { sourceHostname } from "@/utils/sourceReferences";

interface SourceReferencesProps {
  /** Already validated with `normalizeSourceReferences`. */
  sources: SourceReference[] | undefined;
}

/**
 * Citations shown beside a supported agent answer (#674). Available sources open in a new tab
 * with a safe `rel`; unavailable ones are listed as plain text with the reason, never as links.
 * Listing a source does not mean the answer was verified against it.
 */
export function SourceReferences({ sources }: SourceReferencesProps) {
  const headingId = useId();
  if (!sources || sources.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className="mt-3 rounded-lg border border-gray-800 bg-gray-900/40 p-3">
      <h4 id={headingId} className="text-xs font-medium uppercase tracking-wide text-gray-400">
        Sources
      </h4>
      <ol className="mt-2 space-y-2">
        {sources.map((source, index) => (
          <li key={source.id} className="flex gap-2 text-sm">
            <span className="shrink-0 text-xs text-gray-500" aria-hidden="true">
              [{index + 1}]
            </span>
            <div className="min-w-0">
              {source.status === "available" && source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel={EXTERNAL_LINK_REL}
                  className="inline-flex items-center gap-1 text-purple-300 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                >
                  <span className="truncate">{source.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 text-gray-400">
                  <FileX className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{source.title}</span>
                  <span className="text-xs text-amber-300">· Source unavailable</span>
                </span>
              )}
              {source.status === "available" && source.url && (
                <p className="text-xs text-gray-500">{sourceHostname(source.url)}</p>
              )}
              {source.status === "unavailable" && source.unavailableReason && (
                <p className="text-xs text-gray-500">{source.unavailableReason}</p>
              )}
              {source.snippet && <p className="mt-0.5 text-xs text-gray-400">&ldquo;{source.snippet}&rdquo;</p>}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-gray-500">
        Sources are provided by the agent. Check them before relying on this answer.
      </p>
    </section>
  );
}

export default SourceReferences;
