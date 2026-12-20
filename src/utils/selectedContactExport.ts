/** Export only an explicitly selected contact group (#646). */

import { contactsToVCard, type VCardContact } from '@/utils/contactsVCard';

export interface SelectableContact extends VCardContact {
  id: string;
}

export interface ContactExportDownload {
  filename: string;
  mimeType: 'text/vcard;charset=utf-8';
  content: string;
}

export function selectContacts<T extends SelectableContact>(
  contacts: readonly T[],
  selectedIds: readonly string[],
): T[] {
  const selected = new Set(selectedIds);
  return contacts.filter((contact) => selected.has(contact.id));
}

/** Build a download payload without exporting contacts that were not selected. */
export function buildSelectedContactExport<T extends SelectableContact>(
  contacts: readonly T[],
  selectedIds: readonly string[],
): ContactExportDownload {
  const selected = selectContacts(contacts, selectedIds);
  return {
    filename: `chenpilot-contacts-${new Date().toISOString().slice(0, 10)}.vcf`,
    mimeType: 'text/vcard;charset=utf-8',
    content: contactsToVCard(selected),
  };
}
