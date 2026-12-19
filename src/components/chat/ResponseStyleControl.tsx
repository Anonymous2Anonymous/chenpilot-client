"use client";

import React, { useId, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  RESPONSE_FORMAT_OPTIONS,
  RESPONSE_LENGTH_OPTIONS,
  describeResponseStyle,
  isDefaultResponseStyle,
  DEFAULT_RESPONSE_STYLE,
  type ResponseStyle,
} from "@/utils/responseStyle";

interface ResponseStyleControlProps {
  value: ResponseStyle;
  onChange: (style: ResponseStyle) => void;
}

/**
 * Response-style picker for the current conversation (#676). The active style is always visible
 * on the trigger, options are fixed lists, and "Reset to default" undoes every choice.
 */
export function ResponseStyleControl({ value, onChange }: ResponseStyleControlProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const summary = describeResponseStyle(value);

  const radioGroup = <T extends string>(
    legend: string,
    name: string,
    options: ReadonlyArray<{ value: T; label: string }>,
    selected: T,
    update: (next: T) => void,
  ) => (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-xs font-medium text-gray-300">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className="flex cursor-pointer items-center gap-2 text-sm text-gray-200">
          <input
            type="radio"
            name={`${panelId}-${name}`}
            value={option.value}
            checked={selected === option.value}
            onChange={() => update(option.value)}
            className="accent-purple-500"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Response style: ${summary}`}
        onClick={() => setOpen((current) => !current)}
        className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
          isDefaultResponseStyle(value) ? "text-gray-400 hover:text-white" : "bg-purple-600/20 text-purple-200"
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Style: {summary}</span>
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Response style for this conversation"
          className="absolute bottom-full left-0 z-20 mb-2 w-64 space-y-3 rounded-lg border border-gray-700 bg-gray-900 p-3 shadow-xl"
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
        >
          <p className="text-xs text-gray-400">
            Applies to this conversation only. Replies follow these as a guide and may not always match.
          </p>
          {radioGroup("Length", "length", RESPONSE_LENGTH_OPTIONS, value.length, (length) =>
            onChange({ ...value, length }),
          )}
          {radioGroup("Format", "format", RESPONSE_FORMAT_OPTIONS, value.format, (format) =>
            onChange({ ...value, format }),
          )}
          <div className="flex justify-between">
            <button
              type="button"
              disabled={isDefaultResponseStyle(value)}
              onClick={() => onChange(DEFAULT_RESPONSE_STYLE)}
              className="text-xs text-gray-300 hover:text-white disabled:opacity-40"
            >
              Reset to default
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-xs text-purple-300 hover:text-purple-200">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ResponseStyleControl;
