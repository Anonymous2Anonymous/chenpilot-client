/**
 * Tool activity summaries (#679).
 *
 * While the agent works, the backend may report which tools it is running. The client shows
 * only a fixed, supported category per tool ("Checking wallet balances") and its status. Tool
 * names, arguments, results, addresses and any other payload are never read or displayed:
 * `normalizeToolActivity` keeps the category and status fields only, and unknown categories
 * are dropped rather than shown raw.
 */

export const TOOL_ACTIVITY_CATEGORIES = {
  wallet: "Checking wallet balances",
  payments: "Preparing a payment",
  trading: "Getting swap and trade quotes",
  defi: "Looking up DeFi positions and vaults",
  contacts: "Looking up contacts",
  market_data: "Fetching market data",
  transactions: "Reading transaction history",
  search: "Searching supported sources",
} as const;

export type ToolActivityCategory = keyof typeof TOOL_ACTIVITY_CATEGORIES;
export type ToolActivityStatus = "running" | "completed" | "failed";

export interface ToolActivityItem {
  category: ToolActivityCategory;
  status: ToolActivityStatus;
}

/** Most categories shown at once; the list is per request and small by nature. */
const MAX_ITEMS = Object.keys(TOOL_ACTIVITY_CATEGORIES).length;

const STATUS_ALIASES: Record<string, ToolActivityStatus> = {
  started: "running",
  running: "running",
  in_progress: "running",
  completed: "completed",
  done: "completed",
  succeeded: "completed",
  failed: "failed",
  error: "failed",
};

export const isToolActivityCategory = (value: unknown): value is ToolActivityCategory =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(TOOL_ACTIVITY_CATEGORIES, value);

/**
 * Read a backend tool event. Returns null unless it names a supported category and a known
 * status; every other field is ignored on purpose.
 */
export const normalizeToolActivity = (value: unknown): ToolActivityItem | null => {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const category = typeof raw.category === "string" ? raw.category.toLowerCase() : raw.category;
  if (!isToolActivityCategory(category)) return null;
  const status = typeof raw.status === "string" ? STATUS_ALIASES[raw.status.toLowerCase()] : undefined;
  if (!status) return null;
  return { category, status };
};

/** One row per category, keeping first-seen order; the latest status wins. */
export const mergeToolActivity = (items: ToolActivityItem[], next: ToolActivityItem): ToolActivityItem[] => {
  const index = items.findIndex((item) => item.category === next.category);
  if (index === -1) return [...items, next].slice(0, MAX_ITEMS);
  const updated = items.slice();
  updated[index] = next;
  return updated;
};

export const toolActivityLabel = (item: ToolActivityItem): string => {
  const base = TOOL_ACTIVITY_CATEGORIES[item.category];
  if (item.status === "completed") return `${base} — done`;
  if (item.status === "failed") return `${base} — did not finish`;
  return `${base}…`;
};
