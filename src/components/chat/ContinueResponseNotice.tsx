"use client";

import React from "react";
import { ArrowDownToLine } from "lucide-react";

interface ContinueResponseNoticeProps {
  onContinue: () => void;
  isContinuing?: boolean;
  disabled?: boolean;
}

/**
 * Shown under a reply the backend reported as cut off (#677). Continuing appends to the same
 * reply; the original prompt is not sent again.
 */
export function ContinueResponseNotice({ onContinue, isContinuing = false, disabled = false }: ContinueResponseNoticeProps) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-gray-700 bg-gray-900/60 px-3 py-2 text-xs text-gray-300">
      <span>This response was cut off before it finished.</span>
      <button
        type="button"
        onClick={onContinue}
        disabled={disabled || isContinuing}
        aria-busy={isContinuing}
        className="flex items-center gap-1 font-medium text-purple-300 hover:text-purple-200 disabled:opacity-40"
      >
        <ArrowDownToLine aria-hidden="true" className="h-3.5 w-3.5" />
        <span>{isContinuing ? "Continuing…" : "Continue response"}</span>
      </button>
    </div>
  );
}
