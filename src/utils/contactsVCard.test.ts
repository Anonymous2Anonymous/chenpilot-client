import { describe, it, expect } from 'vitest';
import { contactsToVCard } from './contactsVCard';

describe('contactsToVCard (#482)', () => {
  it('writes one card per contact with only the name and address', () => {
    const contact = { name: 'Ada', address: 'GABC', note: 'private note' };
    expect(contactsToVCard([contact])).toBe(
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada\r\nX-STELLAR-ADDRESS:GABC\r\nEND:VCARD\r\n',
    );
  });

  it('escapes characters that would break the format', () => {
    const card = contactsToVCard([{ name: 'A, B; C\\D\nEND:VCARD', address: 'G1' }]);
    expect(card).toContain('FN:A\\, B\\; C\\\\D\\nEND:VCARD\r\n');
  });

  it('is empty when nothing is selected', () => {
    expect(contactsToVCard([])).toBe('');
  });
});
