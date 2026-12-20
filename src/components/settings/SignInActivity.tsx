"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { SignInActivityEvent, SignInActivityPage } from "@/types";
import {
  describeDevice,
  describeLocation,
  loadSignInActivity,
  maskIpAddress,
  reportSignInEvent,
  revokeSession,
} from "@/services/sessionService";
import { getFormattingLocale } from "@/lib/i18n/localePreference";
import { readTrustedSessionLabels, saveTrustedSessionLabel } from "@/utils/sessionLabels";

const EVENT_LABELS: Record<SignInActivityEvent["type"], string> = {
  sign_in: "Sign-in",
  sign_out: "Sign-out",
  password_change: "Password changed",
  reauthentication: "Identity confirmed",
  token_refresh: "Session refreshed",
};

type ViewState =
  | { kind: "loading" }
  | { kind: "unsupported" }
  | { kind: "error"; message: string }
  | { kind: "ready"; page: SignInActivityPage };

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(getFormattingLocale('date'), { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/**
 * Recent sign-in activity (#257): date, approximate device/browser and outcome. IP-level
 * detail is hidden by default and, when shown, coarsened. Revoke/report appear only when
 * the backend advertises support.
 */
export function SignInActivity() {
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  const [showDetails, setShowDetails] = useState(false);
  const [outcomeFilter, setOutcomeFilter] = useState<"all" | "success" | "failure">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [revoked, setRevoked] = useState<Set<string>>(new Set());
  const [reported, setReported] = useState<Set<string>>(new Set());
  const [sessionLabels, setSessionLabels] = useState<Record<string, string>>({});
  const [labelDrafts, setLabelDrafts] = useState<Record<string, string>>({});
  const [pendingRevoke, setPendingRevoke] = useState<SignInActivityEvent | null>(null);

  useEffect(() => {
    setSessionLabels(readTrustedSessionLabels());
  }, []);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const result = await loadSignInActivity();
    if (result.status === "ok") setState({ kind: "ready", page: result.page });
    else if (result.status === "unsupported") setState({ kind: "unsupported" });
    else setState({ kind: "error", message: result.message });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (key: string, run: () => Promise<void>, done: () => void, success: string) => {
    setPending(key);
    setNotice(null);
    try {
      await run();
      done();
      setNotice(success);
    } catch {
      setNotice("That didn't work. Please try again.");
    } finally {
      setPending(null);
    }
  };

  if (state.kind === "loading") {
    return <p role="status" className="text-sm text-gray-400">Loading recent activity…</p>;
  }
  if (state.kind === "unsupported") {
    return <p className="text-sm text-gray-400">Sign-in activity isn&apos;t available for your account yet.</p>;
  }
  if (state.kind === "error") {
    return (
      <div role="alert" className="flex items-center gap-3 text-sm text-red-400">
        <span>{state.message}</span>
        <Button variant="ghost" size="sm" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  const { events, capabilities } = state.page;
  if (events.length === 0) {
    return <p className="text-sm text-gray-400">No recent sign-in activity.</p>;
  }

  const filteredEvents = events.filter((event) => {
    const eventTime = Date.parse(event.occurredAt);
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY;
    return (
      (outcomeFilter === "all" || event.outcome === outcomeFilter) &&
      eventTime >= fromTime &&
      eventTime <= toTime
    );
  });

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-xs text-gray-400">
        <input type="checkbox" checked={showDetails} onChange={(e) => setShowDetails(e.target.checked)} />
        Show network details
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs text-gray-400">
          Outcome
          <select
            aria-label="Filter sign-in activity by outcome"
            value={outcomeFilter}
            onChange={(event) => setOutcomeFilter(event.target.value as typeof outcomeFilter)}
            className="rounded border border-gray-700 bg-gray-900 px-2 py-1.5 text-sm text-white"
          >
            <option value="all">All outcomes</option>
            <option value="success">Successful</option>
            <option value="failure">Failed</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs text-gray-400">
          From
          <input
            type="date"
            aria-label="Filter sign-in activity from date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-white"
          />
        </label>
        <label className="grid gap-1 text-xs text-gray-400">
          Through
          <input
            type="date"
            aria-label="Filter sign-in activity through date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-white"
          />
        </label>
      </div>
      <ul className="divide-y divide-gray-800" aria-label="Recent sign-in activity">
        {filteredEvents.map((event) => {
          const location = describeLocation(event);
          const network = showDetails ? maskIpAddress(event.ipAddress) : null;
          const sessionRevoked = event.sessionId ? revoked.has(event.sessionId) : false;
          const sessionLabel = event.sessionId ? sessionLabels[event.sessionId] : undefined;
          return (
            <li key={event.id} className="flex flex-wrap items-start justify-between gap-2 py-3" data-testid="activity-event">
              <div className="min-w-0">
                <p className="text-sm text-white">
                  {EVENT_LABELS[event.type]}{" "}
                  <span className={event.outcome === "success" ? "text-green-400" : "text-red-400"}>
                    {event.outcome === "success" ? "succeeded" : "failed"}
                  </span>
                  {event.current && (
                    <span className="ml-2 rounded-full bg-gray-800 px-2 py-0.5 text-xs text-gray-300">This device</span>
                  )}
                </p>
                <p className="text-xs text-gray-400">
                  <time dateTime={event.occurredAt}>{formatDate(event.occurredAt)}</time> · {describeDevice(event)}
                  {location ? ` · ${location}` : ""}
                  {network ? ` · ${network}` : ""}
                </p>
                {sessionLabel && <p className="mt-1 text-xs text-cyan-200">Saved label: {sessionLabel}</p>}
                {event.type === "sign_in" && event.outcome === "success" && event.sessionId && (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-gray-400 hover:text-white">
                      {sessionLabel ? "Edit session label" : "Name this browser session"}
                    </summary>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        aria-label={`Label ${describeDevice(event)} session`}
                        maxLength={40}
                        value={labelDrafts[event.sessionId] ?? sessionLabel ?? ""}
                        onChange={(inputEvent) => setLabelDrafts((current) => ({
                          ...current,
                          [event.sessionId!]: inputEvent.target.value,
                        }))}
                        placeholder="e.g. Personal laptop"
                        className="min-w-0 rounded border border-gray-700 bg-gray-900 px-2 py-1 text-white placeholder:text-gray-500"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const next = saveTrustedSessionLabel(
                            event.sessionId!,
                            labelDrafts[event.sessionId!] ?? sessionLabel ?? "",
                          );
                          setSessionLabels(next);
                          setLabelDrafts((current) => {
                            const drafts = { ...current };
                            delete drafts[event.sessionId!];
                            return drafts;
                          });
                        }}
                      >
                        Save label
                      </Button>
                    </div>
                  </details>
                )}
              </div>
              <div className="flex gap-2">
                {capabilities.revokeSession && event.sessionId && !event.current && event.outcome === "success" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending !== null || sessionRevoked}
                    onClick={() => setPendingRevoke(event)}
                  >
                    {sessionRevoked ? "Signed out" : "Sign out session"}
                  </Button>
                )}
                {capabilities.reportEvent && !event.current && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending !== null || reported.has(event.id)}
                    onClick={() =>
                      act(
                        `report:${event.id}`,
                        () => reportSignInEvent(event.id),
                        () => setReported((prev) => new Set(prev).add(event.id)),
                        "Thanks. We'll review this activity. Consider changing your password.",
                      )
                    }
                  >
                    {reported.has(event.id) ? "Reported" : "This wasn't me"}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
        {filteredEvents.length === 0 && (
          <li role="status" className="py-4 text-sm text-gray-400">
            No sign-in events match these filters.
          </li>
        )}
      </ul>
      {pendingRevoke?.sessionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="revoke-session-title" className="w-full max-w-md rounded-lg border border-gray-700 bg-gray-950 p-6 shadow-xl">
            <h2 id="revoke-session-title" className="text-lg font-semibold text-white">
              Sign out this browser session?
            </h2>
            <p className="mt-3 text-sm text-gray-300">
              {sessionLabels[pendingRevoke.sessionId] || describeDevice(pendingRevoke)} · {formatDate(pendingRevoke.occurredAt)}
            </p>
            <p className="mt-2 text-sm text-gray-400">
              Only this session will be signed out. Your current session and other browsers will remain signed in.
            </p>
            {notice && <p role="status" className="mt-3 text-sm text-amber-300">{notice}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" disabled={pending !== null} onClick={() => setPendingRevoke(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={pending !== null}
                onClick={() => {
                  const target = pendingRevoke;
                  if (!target.sessionId) return;
                  void act(
                    `revoke:${target.id}`,
                    () => revokeSession(target.sessionId!),
                    () => {
                      setRevoked((prev) => new Set(prev).add(target.sessionId!));
                      setPendingRevoke(null);
                    },
                    "That session was signed out.",
                  );
                }}
              >
                Sign out this session
              </Button>
            </div>
          </section>
        </div>
      )}
      {notice && (
        <p role="status" className="text-sm text-gray-300">
          {notice}
        </p>
      )}
    </div>
  );
}

export default SignInActivity;
