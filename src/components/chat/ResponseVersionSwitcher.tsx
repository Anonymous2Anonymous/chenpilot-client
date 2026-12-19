"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ResponseVersionSwitcherProps {
  /** Zero-based index of the version shown. */
  activeIndex: number;
  total: number;
  onSelect: (index: number) => void;
  disabled?: boolean;
}

/**
 * Switch between regenerated answers to the same prompt (#678). Hidden until a response has
 * more than one version.
 */
export function ResponseVersionSwitcher({ activeIndex, total, onSelect, disabled = false }: ResponseVersionSwitcherProps) {
  if (total < 2) return null;
  const current = activeIndex + 1;
  return (
    <div role="group" aria-label="Response versions" className="flex items-center gap-1 text-xs text-gray-400">
      <button
        type="button"
        onClick={() => onSelect(activeIndex - 1)}
        disabled={disabled || activeIndex <= 0}
        aria-label="Previous version"
        className="rounded p-0.5 hover:text-white disabled:opacity-40 disabled:hover:text-gray-400"
      >
        <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
      <span aria-live="polite">
        Version {current} of {total}
      </span>
      <button
        type="button"
        onClick={() => onSelect(activeIndex + 1)}
        disabled={disabled || activeIndex >= total - 1}
        aria-label="Next version"
        className="rounded p-0.5 hover:text-white disabled:opacity-40 disabled:hover:text-gray-400"
      >
        <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
