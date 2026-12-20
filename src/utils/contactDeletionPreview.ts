/** Privacy-safe preview data for destructive contact cleanup (#647). */

export interface DeletionPreviewItem {
  id: string;
  name: string;
  maskedAddress: string;
}

export interface ContactDeletionPreview {
  count: number;
  items: DeletionPreviewItem[];
}

const maskAddress = (address: string): string => {
  const value = address.trim();
  if (value.length <= 10) return value ? `${value.slice(0, 3)}…` : 'unknown address';
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
};

/** Return exactly what a bulk action will affect, without exposing full addresses. */
export function buildContactDeletionPreview<T extends { id: string; name: string; address: string }>(
  contacts: readonly T[],
  selectedIds: readonly string[],
): ContactDeletionPreview {
  const selected = new Set(selectedIds);
  const items = contacts
    .filter((contact) => selected.has(contact.id))
    .map(({ id, name, address }) => ({ id, name, maskedAddress: maskAddress(address) }));
  return { count: items.length, items };
}
