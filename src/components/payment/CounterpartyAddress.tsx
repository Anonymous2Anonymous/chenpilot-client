import React from 'react';

interface CounterpartyAddressProps {
  address: string;
  contactName?: string;
  className?: string;
}

export function CounterpartyAddress({
  address,
  contactName,
  className = '',
}: CounterpartyAddressProps) {
  if (!contactName) {
    return (
      <span className={`font-mono text-sm ${className}`} data-testid="counterparty-address">
        {address}
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-col sm:flex-row sm:items-center gap-1 ${className}`} data-testid="counterparty-container">
      <span className="font-medium text-foreground" data-testid="counterparty-label">
        {contactName}
      </span>
      <span className="font-mono text-xs text-muted-foreground" data-testid="counterparty-address">
        ({address})
      </span>
    </span>
  );
}
