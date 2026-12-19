import { normalizeContactAddress } from '@/utils/validation';

/**
 * Finds a saved contact that already uses `address`, ignoring case and
 * surrounding whitespace (#479). Pass `excludeId` when editing, so a contact
 * is not reported as a duplicate of itself.
 */
export function findDuplicateContact<T extends { id: string; address: string }>(
  contacts: readonly T[],
  address: string,
  excludeId?: string,
): T | undefined {
  const target = normalizeContactAddress(address);
  if (!target) return undefined;
  return contacts.find((c) => c.id !== excludeId && normalizeContactAddress(c.address) === target);
}
