"use client";

import React from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { toolActivityLabel, type ToolActivityItem } from "@/utils/toolActivity";

interface ToolActivitySummaryProps {
  items: ToolActivityItem[];
  reducedMotion?: boolean;
}

/**
 * What the agent is doing right now, as supported tool categories only (#679). Never shows
 * tool names, arguments, results or other payloads; see `normalizeToolActivity`.
 */
export function ToolActivitySummary({ items, reducedMotion = false }: ToolActivitySummaryProps) {
  if (items.length === 0) return null;
  return (
    <div role="status" aria-live="polite" aria-label="Agent activity" className="mt-3 border-t border-gray-800 pt-3">
      <ul className="space-y-1.5 text-xs text-gray-300">
        {items.map((item) => (
          <li key={item.category} className="flex items-center gap-2" data-status={item.status}>
            {item.status === "running" && (
              <Loader2 aria-hidden="true" className={`h-3.5 w-3.5 text-purple-300 ${reducedMotion ? "" : "animate-spin"}`} />
            )}
            {item.status === "completed" && <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-green-400" />}
            {item.status === "failed" && <XCircle aria-hidden="true" className="h-3.5 w-3.5 text-amber-400" />}
            <span>{toolActivityLabel(item)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
