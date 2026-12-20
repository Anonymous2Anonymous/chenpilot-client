import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { TrustlineRemovalExplanation } from '../TrustlineRemovalExplanation';

describe('TrustlineRemovalExplanation', () => {
  it('renders asset code, balance, and reserve rebate correctly', () => {
    render(
      <TrustlineRemovalExplanation
        assetCode="USDC"
        issuer="GAUSDCISSUERADDRESSEXAMPLE"
        currentBalance="0.0000000"
        reserveRebate="0.5000000"
      />
    );

    expect(screen.getByText(/Review Asset Removal: USDC/i)).toBeInTheDocument();
    expect(screen.getByText(/0.0000000 USDC/i)).toBeInTheDocument();
    expect(screen.getByText(/\+0.5000000 XLM/i)).toBeInTheDocument();
    expect(screen.getByText(/GAUSDCISSUERADDRESSEXAMPLE/i)).toBeInTheDocument();
  });

  it('disables confirmation and displays warning when balance is positive', () => {
    const onConfirm = vi.fn();
    render(
      <TrustlineRemovalExplanation
        assetCode="USDC"
        currentBalance="15.5000000"
        reserveRebate="0.5000000"
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText(/You still hold a positive balance/i)).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: /Proceed with Removal/i });
    expect(confirmBtn).toBeDisabled();
  });
});
