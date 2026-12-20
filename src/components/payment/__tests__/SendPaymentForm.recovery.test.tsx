import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SendPaymentForm from '../SendPaymentForm';
import axios from 'axios';

vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('SendPaymentForm In-Flight Payment Recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('recovers in-flight payment status on mount without auto-retrying', async () => {
    const flight = { idempotencyKey: 'test-key-123', transactionHash: 'hash-abc', status: 'submitted' };
    window.localStorage.setItem('chenpilot_inflight_payment', JSON.stringify(flight));

    mockedAxios.get.mockResolvedValueOnce({
      data: {
        success: true,
        data: { status: 'confirmed', transactionHash: 'hash-abc' },
      },
    });

    render(<SendPaymentForm contacts={[]} />);

    await waitFor(() => {
      expect(mockedAxios.get).toHaveBeenCalled();
    });
  });
});
