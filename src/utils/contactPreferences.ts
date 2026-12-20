/** Stable, browser-safe preferences for the contacts table (#645). */

export const CONTACT_COLUMN_IDS = ['name', 'address', 'tokenType', 'lastUsed'] as const;
export type ContactColumnId = (typeof CONTACT_COLUMN_IDS)[number];

export const DEFAULT_CONTACT_COLUMNS: readonly ContactColumnId[] = [
  'name',
  'address',
  'tokenType',
];

const STORAGE_KEY = 'chenpilot.contacts.column-preferences.v1';

const isColumnId = (value: unknown): value is ContactColumnId =>
  typeof value === 'string' && CONTACT_COLUMN_IDS.includes(value as ContactColumnId);

/** Read preferences without allowing malformed local storage to break the contacts page. */
export function readContactColumnPreferences(
  storage: Pick<Storage, 'getItem'> | null = typeof window === 'undefined' ? null : window.localStorage,
): ContactColumnId[] {
  if (!storage) return [...DEFAULT_CONTACT_COLUMNS];

  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null');
    if (!Array.isArray(parsed)) return [...DEFAULT_CONTACT_COLUMNS];
    const columns = parsed.filter(isColumnId);
    return columns.length ? [...new Set(columns)] : [...DEFAULT_CONTACT_COLUMNS];
  } catch {
    return [...DEFAULT_CONTACT_COLUMNS];
  }
}

/** Persist only known columns so a future UI change cannot poison saved preferences. */
export function writeContactColumnPreferences(
  columns: readonly string[],
  storage: Pick<Storage, 'setItem'> | null = typeof window === 'undefined' ? null : window.localStorage,
): ContactColumnId[] {
  const safeColumns = columns.filter(isColumnId);
  const next = safeColumns.length ? [...new Set(safeColumns)] : [...DEFAULT_CONTACT_COLUMNS];
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable in private browsing or a restricted iframe.
  }
  return next;
}

/** Normalise an alias before it is stored or compared. */
export const normalizeContactAlias = (value: string): string => value.trim().replace(/\s+/g, ' ');

/** Match a contact by its display name, address, or any configured alias (#644). */
export function matchesContactAlias(
  contact: { name: string; address: string; aliases?: readonly string[] },
  query: string,
): boolean {
  const needle = normalizeContactAlias(query).toLowerCase();
  if (!needle) return true;
  return [contact.name, contact.address, ...(contact.aliases ?? [])]
    .map(normalizeContactAlias)
    .some((value) => value.toLowerCase().includes(needle));
}
