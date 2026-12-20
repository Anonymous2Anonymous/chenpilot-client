import { describe, expect, it } from 'vitest';
import { getSafeApplicationPath } from './safeDestination';

describe('getSafeApplicationPath', () => {
  it('returns same-origin application paths unchanged', () => {
    expect(getSafeApplicationPath('/settings?tab=security#password')).toBe('/settings?tab=security#password');
  });

  it('rejects external and protocol-relative targets', () => {
    expect(getSafeApplicationPath('https://evil.example')).toBe('/chat');
    expect(getSafeApplicationPath('//evil.example/path')).toBe('/chat');
    expect(getSafeApplicationPath('/\\evil.example')).toBe('/chat');
  });

  it('rejects auth and overly long destinations', () => {
    expect(getSafeApplicationPath('/auth/login?next=/admin')).toBe('/chat');
    expect(getSafeApplicationPath(`/${'a'.repeat(2049)}`)).toBe('/chat');
  });
});
