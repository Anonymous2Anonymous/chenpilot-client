/** Deterministic contact merge preview for duplicate cleanup (#643). */

export interface MergeableContact {
  id: string;
  name: string;
  address: string;
  note?: string;
  aliases?: readonly string[];
  defaultMemo?: string;
  defaultMemoType?: string;
  isFavorite?: boolean;
  lastUsed?: string;
  [key: string]: unknown;
}

/**
 * Merge a duplicate into the selected primary contact without changing its id or
 * canonical address. The result is pure and can be shown for confirmation first.
 */
export function mergeContactPreview<T extends MergeableContact>(primary: T, duplicate: T): T {
  const aliases = [...new Set([
    ...(primary.aliases ?? []),
    ...(duplicate.aliases ?? []),
    duplicate.name,
  ].map((value) => value.trim()).filter(Boolean))];
  const dates = [primary.lastUsed, duplicate.lastUsed].filter(Boolean) as string[];
  const lastUsed = dates.sort((a, b) => Date.parse(b) - Date.parse(a))[0];

  return {
    ...primary,
    note: primary.note || duplicate.note,
    aliases,
    defaultMemo: primary.defaultMemo || duplicate.defaultMemo,
    defaultMemoType: primary.defaultMemoType || duplicate.defaultMemoType,
    isFavorite: Boolean(primary.isFavorite || duplicate.isFavorite),
    ...(lastUsed ? { lastUsed } : {}),
  } as T;
}
