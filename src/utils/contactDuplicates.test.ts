import { describe, it, expect } from 'vitest';
import { findDuplicateContact } from './contactDuplicates';

const contacts = [
  { id: '1', address: 'GABC' },
  { id: '2', address: 'GXYZ' },
];

describe('findDuplicateContact (#479)', () => {
  it('matches regardless of case and whitespace', () => {
    expect(findDuplicateContact(contacts, '  gabc ')?.id).toBe('1');
  });

  it('ignores the contact being edited', () => {
    expect(findDuplicateContact(contacts, 'gabc', '1')).toBeUndefined();
    expect(findDuplicateContact(contacts, 'gxyz', '1')?.id).toBe('2');
  });

  it('returns nothing for a new or empty address', () => {
    expect(findDuplicateContact(contacts, 'GNEW')).toBeUndefined();
    expect(findDuplicateContact(contacts, '   ')).toBeUndefined();
  });
});
