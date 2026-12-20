// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ReadOnlyModeBanner } from '../ReadOnlyModeBanner';

describe('ReadOnlyModeBanner', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders nothing when not in read-only mode', () => {
    render(<ReadOnlyModeBanner isReadOnly={false} />);
    expect(screen.queryByTestId('read-only-banner')).toBeNull();
  });

  it('renders the warning banner when in read-only mode', () => {
    render(<ReadOnlyModeBanner isReadOnly={true} />);
    expect(screen.getByTestId('read-only-banner')).toBeDefined();
    expect(screen.getByText(/Read-Only Mode:/)).toBeDefined();
    expect(screen.getByText(/Transaction signing is disabled/)).toBeDefined();
  });
});
