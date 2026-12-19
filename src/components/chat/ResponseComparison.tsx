"use client";

import React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { ChatMessage } from "@/types";
import { AgentMarkdown } from "./AgentMarkdown";
import { comparisonText } from "@/utils/responseComparison";

interface ResponseComparisonProps {
  /** The two selected agent responses, in the order the user picked them; null when closed. */
  responses: [ChatMessage, ChatMessage] | null;
  onClose: () => void;
  /** Clear the selection as well as closing the view. */
  onClearSelection?: () => void;
}

const formatTime = (timestamp: string): string => {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

/**
 * Side-by-side view of two agent responses (#675). Responses get neutral labels (A/B) and the
 * view never ranks, scores or highlights one as correct: neither has been verified.
 */
export function ResponseComparison({ responses, onClose, onClearSelection }: ResponseComparisonProps) {
  return (
    <Modal isOpen={responses !== null} onClose={onClose} title="Compare responses" size="xl">
      {responses && (
        <div className="space-y-4">
          <p role="note" className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
            Neither response has been verified as correct. Compare them and check important details,
            such as amounts and addresses, before acting on either.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {responses.map((response, index) => {
              const label = `Response ${index === 0 ? "A" : "B"}`;
              const time = formatTime(response.timestamp);
              return (
                <section
                  key={response.id}
                  aria-label={label}
                  className="min-w-0 rounded-lg border border-gray-700 bg-gray-900/50 p-4"
                >
                  <header className="mb-2 flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-medium text-white">{label}</h3>
                    {time && <span className="text-xs text-gray-500">{time}</span>}
                  </header>
                  <div className="prose prose-invert prose-sm max-h-[60vh] max-w-none overflow-y-auto text-gray-200">
                    <AgentMarkdown>{comparisonText(response.content)}</AgentMarkdown>
                  </div>
                </section>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            {onClearSelection && (
              <Button type="button" variant="ghost" onClick={onClearSelection}>
                Clear selection
              </Button>
            )}
            <Button type="button" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default ResponseComparison;
