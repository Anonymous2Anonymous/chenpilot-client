"use client";

import React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { ConsequentialAction } from "@/utils/actionConfirmation";

export interface PendingAgentAction {
  /** Exactly what will be sent to the agent. */
  request: string;
  actions: ConsequentialAction[];
  /** `send` for a new message, `regenerate` when re-running an earlier prompt. */
  kind: "send" | "regenerate";
}

interface ActionConfirmationDialogProps {
  pending: PendingAgentAction | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Review step before the agent is asked to do something that may change account or
 * application state (#680). Nothing is sent until the user confirms; cancelling keeps the
 * typed message so it can be edited.
 */
export function ActionConfirmationDialog({ pending, onConfirm, onCancel }: ActionConfirmationDialogProps) {
  return (
    <Modal isOpen={pending !== null} onClose={onCancel} title="Review before the agent acts" size="md">
      {pending && (
        <div className="space-y-4 text-sm">
          <p className="text-gray-300">
            {pending.kind === "regenerate"
              ? "Regenerating runs this request again. It may:"
              : "This request may:"}
          </p>
          <ul className="list-disc space-y-1 ps-5 text-gray-100">
            {pending.actions.map((action) => (
              <li key={action.category}>{action.label}</li>
            ))}
          </ul>
          <div>
            <p className="mb-1 text-xs uppercase tracking-wide text-gray-400">Request</p>
            <blockquote className="whitespace-pre-wrap break-words rounded-md border border-gray-700 bg-gray-900 p-3 text-gray-100">
              {pending.request}
            </blockquote>
          </div>
          <p role="note" className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
            Check amounts, assets and recipients before confirming. The agent only receives this request
            after you confirm.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button onClick={onConfirm}>{pending.kind === "regenerate" ? "Confirm and regenerate" : "Confirm and send"}</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
