import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CounterpartyAddress } from '../CounterpartyAddress';

describe('CounterpartyAddress', 
  () => {
    it('renders only address when no contact name is provided', () => {
      render(<CounterpartyAddress address="GABC123456789" />);
      expect(screen.getByTestId('counterparty-address')).toHaveTextContent('GABC123456789');
      expect(screen.queryByTestId('counterparty-label')).not.toBeInTheDocument();
    });

    it('renders contact name beside known address', () => {
      render(<CounterpartyAddress address="GABC123456789" contactName="Alice Smith" />);
      expect(screen.getByTestId('counterparty-label')).toHaveTextContent('Alice Smith');
      expect(screen.getByTestId('counterparty-address')).toHaveTextContent('(GABC123456789)');
    });
  }
);
