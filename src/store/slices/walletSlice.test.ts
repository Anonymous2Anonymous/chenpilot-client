// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import reducer, { connectWallet, disconnectWallet, setReadOnlyMode } from './walletSlice';

describe('walletSlice (read-only mode)', () => {
  it('should handle initial state', () => {
    expect(reducer(undefined, { type: 'unknown' })).toEqual({
      address: null,
      isReadOnly: false,
      isConnected: false,
    });
  });

  it('should handle connectWallet in read-only mode', () => {
    const actual = reducer(
      undefined,
      connectWallet({ address: 'GABCD...', isReadOnly: true })
    );
    expect(actual.isConnected).toBe(true);
    expect(actual.address).toBe('GABCD...');
    expect(actual.isReadOnly).toBe(true);
  });

  it('should handle connectWallet in normal signing mode', () => {
    const actual = reducer(
      undefined,
      connectWallet({ address: 'GABCD...', isReadOnly: false })
    );
    expect(actual.isConnected).toBe(true);
    expect(actual.address).toBe('GABCD...');
    expect(actual.isReadOnly).toBe(false);
  });

  it('should handle disconnectWallet', () => {
    const connected = reducer(
      undefined,
      connectWallet({ address: 'GABCD...', isReadOnly: true })
    );
    const actual = reducer(connected, disconnectWallet());
    expect(actual).toEqual({
      address: null,
      isReadOnly: false,
      isConnected: false,
    });
  });

  it('should handle setReadOnlyMode', () => {
    const connected = reducer(
      undefined,
      connectWallet({ address: 'GABCD...', isReadOnly: false })
    );
    const actual = reducer(connected, setReadOnlyMode(true));
    expect(actual.isReadOnly).toBe(true);
  });
});
