/** The only contact fields that leave the app in an export (#482). */
export interface VCardContact {
  name: string;
  address: string;
}

// RFC 6350 §3.4: backslash, newline, comma and semicolon are escaped in text.
const escapeText = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');

/** Serialises the selected contacts as a vCard 4.0 document. */
export function contactsToVCard(contacts: readonly VCardContact[]): string {
  return contacts
    .map((c) =>
      [
        'BEGIN:VCARD',
        'VERSION:4.0',
        `FN:${escapeText(c.name)}`,
        `X-STELLAR-ADDRESS:${escapeText(c.address)}`,
        'END:VCARD',
        '',
      ].join('\r\n'),
    )
    .join('');
}
