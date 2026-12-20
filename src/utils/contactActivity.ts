/** Helpers for showing activity belonging to one saved contact (#642). */

import { normalizeContactAddress } from '@/utils/validation';

export interface ContactActivityEntry {
  id: string;
  address: string;
  occurredAt: string;
  [key: string]: unknown;
}

/** Keep activity scoped to the selected address and newest-first for presentation. */
export function getRecentContactActivity<T extends ContactActivityEntry>(
  activities: readonly T[],
  address: string,
  limit = 10,
): T[] {
  const target = normalizeContactAddress(address);
  if (!target || limit <= 0) return [];

  return activities
    .filter((entry) => normalizeContactAddress(entry.address) === target)
    .slice()
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
    .slice(0, limit);
}
