import { describe, it, expect } from 'vitest';
import { trimRecipientInput } from './recipientInput';

describe('trimRecipientInput (#488)', () => {
  it('removes surrounding whitespace and invisible characters', () => {
    expect(trimRecipientInput('\u200B \u00A0GABC\n\uFEFF\u200E')).toBe('GABC');
  });

  it('leaves a clean address unchanged', () => {
    expect(trimRecipientInput('GABC')).toBe('GABC');
  });

  it('does not touch characters inside the value', () => {
    expect(trimRecipientInput(' GA\u200BBC ')).toBe('GA\u200BBC');
    expect(trimRecipientInput('GA BC')).toBe('GA BC');
  });
});
